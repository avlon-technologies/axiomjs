import { describe, expect, it, vi } from "vitest";
import { createHttp, effect, form, FormError, HttpError, resource, settled, state, type HttpOptions, type Resource } from "axiomjs";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
};
const tick = () => new Promise((done) => setTimeout(done));

describe("resource", () => {
  it("goes from pending to data, and recovers from an error", async () => {
    let fail = true;
    const r = resource(async () => {
      if (fail) throw new Error("down");
      return [1];
    });
    expect([r.pending, r.data]).toEqual([true, undefined]);
    await tick();
    expect([r.pending, r.error?.message]).toEqual([false, "down"]);
    fail = false;
    const done = r.reload();
    expect([r.pending, r.error]).toEqual([true, undefined]);
    await done;
    expect([r.pending, r.data]).toEqual([false, [1]]);
    expect(() => ((r as any).data = [])).toThrow(/read-only/);
  });

  it("reloads when inputs change and ignores stale results", async () => {
    const input = state({ q: "A" });
    const calls: Record<string, ReturnType<typeof deferred<string>>> = {};
    const signals: AbortSignal[] = [];
    const r = resource(({ signal }) => {
      signals.push(signal);
      return (calls[input.q] = deferred<string>()).promise;
    });
    input.q = "B";
    await settled();
    expect(signals[0]!.aborted).toBe(true);
    calls.B!.resolve("b");
    await tick();
    calls.A!.resolve("a");
    await tick();
    expect(r.data).toBe("b");
  });

  it("keeps data while reloading, and clears it on error", async () => {
    let calls = 0;
    const r = resource(async () => {
      if (calls++) throw new Error("x");
      return 1;
    });
    await tick();
    const done = r.reload();
    expect([r.pending, r.data]).toEqual([true, 1]);
    await done;
    expect([r.error?.message, r.data]).toEqual(["x", undefined]);
  });

  it("cancels without an error", async () => {
    const r = resource(({ signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))));
    r.cancel();
    await tick();
    expect([r.pending, r.error]).toEqual([false, undefined]);
  });

  it("debounces changes but not the first load or reload, and disposal cancels", async () => {
    vi.useFakeTimers();
    try {
      const input = state({ q: "" });
      const load = vi.fn(async () => input.q);
      let r!: Resource<string>;
      const stop = effect(() => void (r ??= resource(load, { debounce: 250 })));
      expect(load).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(0);
      for (const q of ["m", "mu", "mug"]) {
        input.q = q;
        await vi.advanceTimersByTimeAsync(100);
      }
      expect([load.mock.calls.length, r.pending, r.data]).toEqual([1, true, ""]);
      await vi.advanceTimersByTimeAsync(250);
      expect([load.mock.calls.length, r.pending, r.data]).toEqual([2, false, "mug"]);
      input.q = "x";
      await vi.advanceTimersByTimeAsync(10);
      await r.reload();
      expect(load).toHaveBeenCalledTimes(3);
      await vi.advanceTimersByTimeAsync(500);
      expect(load).toHaveBeenCalledTimes(3);
      input.q = "y";
      await vi.advanceTimersByTimeAsync(10);
      stop();
      await vi.advanceTimersByTimeAsync(500);
      expect(load).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("http", () => {
  const client = (respond: (request: Request) => Response | Promise<Response>, extra: HttpOptions = {}) => {
    const requests: Request[] = [];
    const http = createHttp({
      base: "http://test/api",
      fetch: async (request) => {
        requests.push(request);
        return respond(request);
      },
      ...extra,
    });
    return { http, requests };
  };

  it("sends method, query, headers and JSON", async () => {
    const { http, requests } = client(() => Response.json({ id: 1 }), { headers: () => ({ authorization: "Bearer t" }) });
    const result = await http.post<{ id: number }>("/items", { name: "x" }, { query: { a: 1, b: null, c: ["x", "y"] } });
    expect(result).toEqual({ id: 1 });
    const request = requests[0]!;
    expect([request.method, request.url]).toEqual(["POST", "http://test/api/items?a=1&c=x&c=y"]);
    expect(request.headers.get("authorization")).toBe("Bearer t");
    expect(request.headers.get("content-type")).toBe("application/json");
    expect(await request.json()).toEqual({ name: "x" });
  });

  it("handles no content and text", async () => {
    expect(await client(() => new Response(null, { status: 204 })).http.delete("/x")).toBeUndefined();
    expect(await client(() => new Response("hi")).http.get("/x", { as: "text" })).toBe("hi");
  });

  it("distinguishes network, status, decoding and parsing failures", async () => {
    const failure = async (respond: () => Response | Promise<Response>, options = {}): Promise<HttpError> => {
      try {
        await client(respond).http.get("/x?secret=1", options);
      } catch (error) {
        return error as HttpError;
      }
      throw new Error("expected a failure");
    };
    const network = await failure(() => Promise.reject(new TypeError("failed")));
    expect(network).toBeInstanceOf(HttpError);
    expect([network.kind, network.status, network.url]).toEqual(["network", 0, "http://test/api/x"]);
    const status = await failure(() => Response.json({ email: "taken" }, { status: 400 }));
    expect([status.kind, status.status, status.data]).toEqual(["status", 400, { email: "taken" }]);
    expect(JSON.stringify(status) + status.message).not.toMatch(/taken|secret/);
    expect((await failure(() => new Response("{oops"))).kind).toBe("decode");
    expect((await failure(() => new Response("<h1>Oops</h1>", { status: 500 }))).kind).toBe("status");
    const parse = () => {
      throw new Error("not a user");
    };
    expect((await failure(() => Response.json([]), { parse })).kind).toBe("decode");
  });

  it("reports cancellation as AbortError, not as a failure", async () => {
    const onError = vi.fn();
    const hang = (request: Request) => new Promise<Response>((_, reject) => request.signal.addEventListener("abort", () => reject(request.signal.reason)));
    const { http } = client(hang, { onError });
    const controller = new AbortController();
    const result = http.get("/x", { signal: controller.signal }).catch((error: unknown) => error as Error);
    await tick();
    controller.abort();
    expect(await result).toMatchObject({ name: "AbortError" });
    expect(onError).not.toHaveBeenCalled();
  });

  it("intercepts, and never repeats a request", async () => {
    const seen: unknown[] = [];
    const { http, requests } = client(() => new Response(null, { status: 503 }), {
      onRequest: (request) => request.headers.set("x-trace", "1"),
      onResponse: (response) => void seen.push(response.status),
      onError: (error) => void seen.push(error.kind),
    });
    await expect(http.put("/x", {})).rejects.toThrow(/PUT http:\/\/test\/api\/x failed with status 503/);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.headers.get("x-trace")).toBe("1");
    expect(seen).toEqual([503, "status"]);
  });
});

describe("form", () => {
  type Values = { name: string; email: string; tags: string[] };
  type Options = Parameters<typeof form<Values>>[0];
  const create = (options: Partial<Options> = {}) =>
    form<Values>({
      initial: { name: "", email: "", tags: ["a"] },
      validate: (values) => ({
        name: values.name.trim() ? undefined : "Name is required",
        email: values.email.includes("@") ? undefined : "Enter an email address",
      }),
      submit: () => {},
      ...options,
    });
  const fill = (f: { values: Values }) => Object.assign(f.values, { name: "A", email: "a@b" });

  it("blocks invalid submission and shows messages", async () => {
    const submit = vi.fn();
    const f = create({ submit });
    expect(f.errors).toEqual({});
    expect(f.valid).toBe(false);
    expect(await f.submit()).toBe(false);
    expect(f.errors).toEqual({ name: "Name is required", email: "Enter an email address" });
    expect(submit).not.toHaveBeenCalled();
    fill(f);
    expect(f.errors).toEqual({});
  });

  it("shows pending, prevents duplicates, then succeeds", async () => {
    const gate = deferred<void>();
    const submit = vi.fn(() => gate.promise);
    const f = create({ submit });
    fill(f);
    const first = f.submit();
    expect(f.submitting).toBe(true);
    expect(await f.submit()).toBe(false);
    gate.resolve();
    expect(await first).toBe(true);
    expect([f.submitting, f.submitted]).toEqual([false, true]);
    expect(submit.mock.calls).toEqual([[{ name: "A", email: "a@b", tags: ["a"] }, expect.anything()]]);
  });

  it("maps server messages, keeps values, and clears a message when its field changes", async () => {
    const submit = () => {
      throw new FormError({ email: "Taken", form: "Check the form" });
    };
    const f = create({ submit });
    fill(f);
    expect(await f.submit()).toBe(false);
    expect(f.errors).toEqual({ email: "Taken", form: "Check the form" });
    expect(f.values.email).toBe("a@b");
    f.values.email = "c@d";
    expect(f.errors.email).toBeUndefined();
  });

  it("exposes other failures and allows a retry", async () => {
    let fail = true;
    const submit = () => {
      if (fail) throw new Error("500");
    };
    const f = create({ submit });
    fill(f);
    await f.submit();
    expect([f.error?.message, f.submitted, f.values.name]).toEqual(["500", false, "A"]);
    fail = false;
    expect(await f.submit()).toBe(true);
    expect(f.error).toBeUndefined();
  });

  it("tracks touched and dirty, and reset clears everything", async () => {
    const submit = () => {
      throw new Error("x");
    };
    const f = create({ submit });
    f.field("name").touch!();
    expect(f.errors).toEqual({ name: "Name is required" });
    f.values.tags.push("b");
    expect(f.dirty).toBe(true);
    f.values.tags.pop();
    expect(f.dirty).toBe(false);
    fill(f);
    await f.submit();
    f.reset();
    expect([f.values, f.touched, f.dirty, f.error, f.errors]).toEqual([{ name: "", email: "", tags: ["a"] }, {}, false, undefined, {}]);
    f.reset({ name: "Z", email: "z@z", tags: [] });
    expect([f.values.name, f.dirty]).toEqual(["Z", false]);
  });

  it("supports each validation time", () => {
    const typing = create({ validateOn: "input" });
    typing.values.email = "x";
    expect(typing.errors).toEqual({ email: "Enter an email address" });
    const late = create({ validateOn: "submit" });
    late.field("name").touch!();
    expect(late.errors).toEqual({});
  });

  it("ignores a late asynchronous validation result", async () => {
    const calls: Record<string, ReturnType<typeof deferred<{ name?: string }>>> = {};
    const f = create({ check: (values) => (calls[values.name] = deferred()).promise });
    Object.assign(f.values, { name: "old", email: "a@b" });
    f.field("name").touch!();
    expect(f.validating).toBe(true);
    f.values.name = "new";
    f.field("name").touch!();
    calls.new!.resolve({});
    await tick();
    calls.old!.resolve({ name: "Old is taken" });
    await tick();
    expect([f.errors, f.validating]).toEqual([{}, false]);
  });

  it("runs asynchronous validation before submitting", async () => {
    const submit = vi.fn();
    const f = create({ submit, check: async (values) => (values.name === "A" ? { name: "Taken" } : {}) });
    fill(f);
    expect(await f.submit()).toBe(false);
    expect(f.errors.name).toBe("Taken");
    f.values.name = "B";
    expect(await f.submit()).toBe(true);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("ignores the outcome after its owner is gone", async () => {
    const gate = deferred<void>();
    let signal!: AbortSignal;
    let f!: ReturnType<typeof create>;
    const stop = effect(() => {
      f ??= create({
        submit: (_, context) => {
          signal = context.signal;
          return gate.promise;
        },
      });
    });
    fill(f);
    const result = f.submit();
    await tick();
    stop();
    expect(signal.aborted).toBe(true);
    gate.resolve();
    expect(await result).toBe(false);
    expect(f.submitted).toBe(false);
  });
});
