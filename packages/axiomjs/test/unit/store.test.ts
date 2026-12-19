import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, effect, observe, persist, restore, settled, snapshot, state, store, type ActionRecord } from "axiomjs";
import { createHistory } from "axiomjs/devtools";

type Line = { id: string; quantity: number };
const createCart = () =>
  store({
    name: "cart",
    state: { items: [] as Line[], note: "" },
    actions: {
      add(draft, id: string) {
        const item = draft.items.find((x) => x.id === id);
        if (item) item.quantity++;
        else draft.items.push({ id, quantity: 1 });
      },
      remove(draft, id: string) {
        draft.items = draft.items.filter((x) => x.id !== id);
      },
      reverse(draft) {
        draft.items.reverse();
      },
      insert(draft, line: Line) {
        draft.items.push(line);
        draft.items.at(-1)!.quantity++;
      },
      breakAfterEdit(draft) {
        draft.items.length = 0;
        draft.note = "partial";
        throw new Error("boom");
      },
      setNote(draft, note: string) {
        draft.note = note;
      },
    },
  });

const captureErrors = () => {
  const errors: string[] = [];
  vi.stubGlobal("reportError", (error: Error) => errors.push(error.message));
  return errors;
};
afterEach(() => vi.unstubAllGlobals());

describe("transitions", () => {
  it("commits named actions and reuses unchanged parts", () => {
    const cart = createCart();
    cart.add("a");
    cart.add("b");
    const before = snapshot(cart);
    cart.add("b");
    expect(cart.items).toEqual([
      { id: "a", quantity: 1 },
      { id: "b", quantity: 2 },
    ]);
    expect(cart.items[0]).toBe(before.items[0]);
    expect(before.items[1]!.quantity).toBe(1);
    cart.remove("a");
    expect(cart.items).toHaveLength(1);
    cart.add("c");
    cart.reverse();
    expect(cart.items.map((x) => x.id)).toEqual(["c", "b"]);
  });

  it("prevents direct and nested mutation", () => {
    const cart = createCart();
    cart.add("a");
    expect(() => ((cart as any).items = [])).toThrow(/Values of store "cart" are read-only/);
    expect(() => ((cart.items[0] as any).quantity = 9)).toThrow(TypeError);
    expect(() => (cart.items as any).push({})).toThrow(TypeError);
    expect(() => ((cart as any).add = null)).toThrow(/read-only/);
    expect(cart.items).toEqual([{ id: "a", quantity: 1 }]);
  });

  it("leaves state unchanged when an action fails", () => {
    const cart = createCart();
    cart.add("a");
    const before = snapshot(cart);
    expect(() => cart.breakAfterEdit()).toThrow(/Action "breakAfterEdit" of store "cart" failed: boom/);
    expect(snapshot(cart)).toBe(before);
  });

  it("does not adopt or change payload objects", () => {
    const cart = createCart();
    const line = { id: "x", quantity: 1 };
    cart.insert(line);
    expect(line.quantity).toBe(1);
    line.quantity = 50;
    expect(cart.items[0]!.quantity).toBe(2);
    const local = state({ line: { id: "y", quantity: 1 } });
    cart.insert(local.line);
    local.line.quantity = 7;
    expect(cart.items[1]).toEqual({ id: "y", quantity: 2 });
    expect(local.line.quantity).toBe(7);
  });

  it("rejects async actions, nested actions, undeclared state and special objects", () => {
    const other = createCart();
    const s = store({
      name: "s",
      state: { value: null as unknown, extra: 1 },
      actions: {
        async later(draft) {
          draft.extra = 2;
        },
        nested() {
          other.add("a");
        },
        undeclared(draft) {
          (draft as any).surprise = 1;
        },
        set(draft, value: unknown) {
          draft.value = value;
        },
        leak(draft, out: (draft: any) => void) {
          out(draft);
        },
      },
    });
    expect(() => s.later()).toThrow(/must be synchronous/);
    expect(() => s.nested()).toThrow(/cannot change while/);
    expect(() => s.undeclared()).toThrow(/"surprise" is not declared/);
    expect(() => s.set(new Date())).toThrow(/s\.value is a Date/);
    expect(() => s.set({ deep: [() => 1] })).toThrow(/s\.value\.deep\.0 is a function/);
    const loop: any = {};
    loop.self = loop;
    expect(() => s.set(loop)).toThrow(/circular/);
    expect(s.extra).toBe(1);
    expect(other.items).toEqual([]);
    let leaked: any;
    s.leak((draft) => (leaked = draft));
    expect(() => (leaked.extra = 5)).toThrow(/after its action finished/);
  });

  it("deeply freezes shallowly frozen payloads", () => {
    const s = store({
      state: { value: null as any },
      actions: {
        set(draft, value: unknown) {
          draft.value = value;
        },
      },
    });
    const payload = Object.freeze({ inner: { n: 1 } });
    s.set(payload);
    payload.inner.n = 2;
    expect(s.value.inner.n).toBe(1);
  });

  it("validates with check before committing", () => {
    const s = store({
      state: { n: 0 },
      actions: {
        add(draft, by: number) {
          draft.n += by;
        },
      },
      check(next) {
        if (next.n < 0) throw new Error("negative");
      },
    });
    s.add(2);
    expect(() => s.add(-5)).toThrow(/negative/);
    expect(s.n).toBe(2);
  });

  it("isolates instances", () => {
    const a = createCart();
    const b = createCart();
    a.add("x");
    expect(b.items).toEqual([]);
  });

  it("ignores the event when used as a handler", () => {
    const s = store({
      state: { n: 0 },
      actions: {
        up(draft, by = 1) {
          draft.n += by;
        },
      },
    });
    (s.up as (event: unknown) => void)(new Event("click"));
    expect(s.n).toBe(1);
  });

  it("publishes one coherent result to effects and computeds", async () => {
    const s = store({
      state: { q: 2, p: 15 },
      actions: {
        both(draft, q: number, p: number) {
          draft.q = q;
          draft.p = p;
        },
      },
    });
    const total = computed(() => s.q * s.p);
    const seen: number[] = [];
    effect(() => void seen.push(total.value));
    s.both(3, 10);
    expect(total.value).toBe(30);
    s.both(4, 20);
    await settled();
    expect(seen).toEqual([30, 80]);
  });

  it("restores a snapshot as an observable transition", () => {
    const cart = createCart();
    cart.add("a");
    const saved = snapshot(cart);
    cart.add("a");
    const actions: string[] = [];
    observe(cart, (record) => actions.push(record.action));
    restore(cart, saved);
    expect(snapshot(cart)).toEqual(saved);
    expect(actions).toEqual(["@restore"]);
  });
});

describe("observe", () => {
  it("reports outcomes, isolates failures, and stops", () => {
    const errors = captureErrors();
    const cart = createCart();
    const records: ActionRecord[] = [];
    observe(cart, () => {
      throw new Error("observer bug");
    });
    const stop = observe(cart, (record) => records.push(record));
    cart.add("a");
    cart.remove("unknown");
    cart.setNote("");
    expect(() => cart.breakAfterEdit()).toThrow();
    expect(records.map((r) => [r.action, r.outcome])).toEqual([
      ["add", "committed"],
      ["remove", "unchanged"],
      ["setNote", "unchanged"],
      ["breakAfterEdit", "failed"],
    ]);
    expect(records[0]).toMatchObject({ store: "cart", args: ["a"], before: { items: [] }, after: { items: [{ id: "a", quantity: 1 }] } });
    expect(() => ((records[0]!.after as any).items[0].quantity = 5)).toThrow(TypeError);
    expect(errors[0]).toMatch(/Observer of store "cart" failed: observer bug/);
    stop();
    cart.add("b");
    expect(records).toHaveLength(4);
  });
});

describe("history", () => {
  const createSession = () =>
    store({
      name: "session",
      state: { user: { name: "", token: "" }, count: 0 },
      actions: {
        signIn(draft, user: { name: string; token: string }) {
          draft.user = user;
        },
        setToken(draft, token: string) {
          draft.user.token = token;
        },
        tick(draft) {
          draft.count++;
        },
      },
    });

  it("hides redacted values but can still restore them", () => {
    const s = createSession();
    const history = createHistory(s, { redact: ["token", "setToken"] });
    s.signIn({ name: "A", token: "SECRET1" });
    s.setToken("SECRET2");
    expect(JSON.stringify(history.entries)).not.toMatch(/SECRET/);
    expect(history.entries[1]!.args).toEqual(["[redacted]"]);
    history.restore(history.entries[0]!.id);
    expect(s.user.token).toBe("SECRET1");
  });

  it("is bounded, and replays in isolation without side effects", async () => {
    const network = vi.fn();
    const s = createSession();
    effect(() => {
      if (s.count) network();
    });
    const history = createHistory(s, { limit: 3 });
    s.setToken("x");
    s.setToken("y");
    s.tick();
    s.tick();
    expect(history.entries.map((entry) => entry.action)).toEqual(["setToken", "tick", "tick"]);
    await settled();
    network.mockClear();
    const lastId = history.entries.at(-1)!.id;
    expect(history.replay()).toEqual(snapshot(s));
    expect(history.replay((entry) => entry.id !== lastId)).toMatchObject({ count: 1, user: { token: "y" } });
    await settled();
    expect(network).not.toHaveBeenCalled();
    expect(s.count).toBe(2);
  });

  it("restores earlier states, stops and clears", () => {
    const s = createSession();
    const history = createHistory(s, { limit: 3 });
    s.tick();
    s.tick();
    history.restore(1);
    expect(s.count).toBe(1);
    expect(history.entries.at(-1)!.action).toBe("@restore");
    expect(history.replay()).toEqual(snapshot(s));
    history.restore(1, "before");
    expect(s.count).toBe(0);
    expect(() => history.restore(1)).toThrow(/does not exist/);
    history.stop();
    s.tick();
    expect(history.entries.at(-1)!.action).toBe("@restore");
    history.clear();
    expect(history.entries).toEqual([]);
  });

  it("identifies actions that cannot be replayed", () => {
    const s = store({
      state: { n: 0 },
      actions: {
        apply(draft, fn: (n: number) => number) {
          draft.n = fn(draft.n);
        },
      },
    });
    const history = createHistory(s);
    s.apply((n) => n + 1);
    expect(history.entries[0]).toMatchObject({ replayable: false, args: ["(function)"] });
    expect(() => history.replay()).toThrow(/cannot be replayed/);
  });
});

describe("persist", () => {
  const memory = (initial: Record<string, string> = {}) => {
    const data = new Map(Object.entries(initial));
    return {
      data,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
  };
  const create = () =>
    store({
      state: { tasks: [] as string[], secret: "" },
      actions: {
        add(draft, task: string) {
          draft.tasks.push(task);
        },
        hide(draft, secret: string) {
          draft.secret = secret;
        },
      },
    });

  it("saves only included state and restores it", () => {
    const storage = memory();
    const a = create();
    const saved = persist(a, { key: "t", include: ["tasks"], storage });
    expect(saved.status).toBe("empty");
    a.hide("password");
    expect(storage.data.size).toBe(0);
    a.add("one");
    expect(storage.data.get("t")).toBe('{"version":1,"state":{"tasks":["one"]}}');
    const b = create();
    expect(persist(b, { key: "t", include: ["tasks"], storage }).status).toBe("restored");
    expect(b.tasks).toEqual(["one"]);
    saved.clear();
    expect(storage.data.size).toBe(0);
    saved.stop();
    a.add("two");
    expect(storage.data.size).toBe(0);
  });

  it("handles corrupt, incompatible, migrated and unavailable storage", () => {
    const run = (text: string, options = {}) => {
      const s = create();
      const { status } = persist(s, { key: "t", include: ["tasks"], storage: memory({ t: text }), ...options });
      return [status, [...s.tasks]];
    };
    const strings = (saved: any) => saved.tasks.every((task: unknown) => typeof task === "string");
    expect(run("{oops")).toEqual(["corrupt", []]);
    expect(run("null")).toEqual(["corrupt", []]);
    expect(run('{"version":1,"state":{"tasks":"x"}}')).toEqual(["incompatible", []]);
    expect(run('{"version":1,"state":{}}')).toEqual(["incompatible", []]);
    expect(run('{"version":1,"state":{"tasks":[1]}}', { validate: strings })).toEqual(["incompatible", []]);
    expect(run('{"version":0,"state":{"items":["m"]}}')).toEqual(["incompatible", []]);
    expect(run('{"version":0,"state":{"items":["m"]}}', { migrate: (old: any) => ({ tasks: old.items }) })).toEqual(["restored", ["m"]]);
    const denied = () => {
      throw new Error("denied");
    };
    expect(persist(create(), { key: "t", include: ["tasks"], storage: { getItem: denied, setItem: denied, removeItem: denied } }).status).toBe("unavailable");
    expect(() => persist(create(), { key: "t", include: ["typo"], storage: memory() })).toThrow(/no state property "typo"/);
  });

  it("reports failed writes without breaking actions", () => {
    const errors = captureErrors();
    const s = create();
    const setItem = () => {
      throw new Error("quota");
    };
    persist(s, { key: "t", include: ["tasks"], storage: { ...memory(), setItem } });
    s.add("x");
    expect(s.tasks).toEqual(["x"]);
    expect(errors[0]).toMatch(/could not be saved as "t": quota/);
  });
});
