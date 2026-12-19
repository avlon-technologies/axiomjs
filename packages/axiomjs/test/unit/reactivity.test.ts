import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, effect, onCleanup, settled, state } from "axiomjs";

let errors: string[];
beforeEach(() => {
  errors = [];
  vi.stubGlobal("reportError", (error: Error) => errors.push(error.message));
});
afterEach(() => vi.unstubAllGlobals());

describe("state", () => {
  it("is deeply reactive for objects and arrays", async () => {
    const s = state({ user: { name: "A" }, list: [{ n: 1 }] });
    const seen: string[] = [];
    effect(() => void seen.push(`${s.user.name}:${s.list.map((x) => x.n).join()}`));
    s.user.name = "B";
    await settled();
    s.list.push({ n: 2 });
    await settled();
    s.list[0]!.n = 9;
    await settled();
    s.list.splice(0, 1);
    await settled();
    expect(seen).toEqual(["A:1", "B:1", "B:1,2", "B:9,2", "B:2"]);
  });

  it("copies its initial value, so instances are independent", () => {
    const initial = { nested: { n: 0 } };
    const a = state(initial);
    const b = state(initial);
    a.nested.n = 5;
    expect(b.nested.n).toBe(0);
    expect(initial.nested.n).toBe(0);
  });

  it("tracks added and deleted properties, and large dictionaries", async () => {
    const s = state<Record<string, number>>({});
    let keys = "";
    let third: number | undefined;
    let sum = 0;
    effect(() => void (keys = Object.keys(s).join()));
    effect(() => void (third = s["k3"]));
    for (let i = 0; i < 20; i++) s[`k${i}`] = i;
    await settled();
    expect(keys.split(",")).toHaveLength(20);
    expect(third).toBe(3);
    effect(() => void (sum = Object.values(s).reduce((a, b) => a + b, 0)));
    s["k15"] = 1000;
    delete s["k3"];
    await settled();
    expect(sum).toBe(190 - 15 - 3 + 1000);
    expect(third).toBeUndefined();
  });

  it("ignores assignments that change nothing", async () => {
    const s = state({ n: 1, list: [1] });
    const run = vi.fn(() => void [s.n, s.list.length]);
    effect(run);
    s.n = 1;
    s.list = s.list;
    await settled();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("keeps the identity of reactive items", () => {
    const s = state({ items: [{ id: 1 }, { id: 2 }], selected: undefined as { id: number } | undefined });
    s.selected = s.items[1];
    expect(s.selected).toBe(s.items[1]);
    expect(s.items.indexOf(s.selected!)).toBe(1);
    expect(s.items.includes(s.items[0]!)).toBe(true);
  });

  it("rejects unsupported values with an explanation", () => {
    expect(() => state(new Map())).toThrow(/Map is not reactive/);
    expect(() => state({ tags: new Set() })).toThrow(/Set is not reactive/);
    expect(() => state(0 as never)).toThrow(/plain object or array/);
    expect(() =>
      state({
        get full() {
          return 1;
        },
      }),
    ).toThrow(/Use computed/);
    const s = state<{ x: unknown }>({ x: 1 });
    expect(() => (s.x = new Map())).toThrow(/Map is not reactive/);
  });

  it("keeps class instances by reference", () => {
    const date = new Date(0);
    expect(state({ date }).date).toBe(date);
  });

  it("does not let untrusted keys replace the prototype", () => {
    const s = state<Record<string, unknown>>(JSON.parse('{"a":1,"__proto__":{"admin":true}}'));
    s["__proto__"] = { admin: true };
    expect(s.admin).toBeUndefined();
    expect(({} as any).admin).toBeUndefined();
  });

  it("does not subscribe an effect to an array it only changes", async () => {
    const s = state({ log: [] as number[], n: 0 });
    const run = vi.fn(() => void s.log.push(s.n));
    effect(run);
    s.n = 1;
    await settled();
    expect(run).toHaveBeenCalledTimes(2);
    expect(errors).toEqual([]);
  });
});

describe("computed", () => {
  it("is consistent immediately, cached and read-only", () => {
    const s = state({ quantity: 2, price: 15 });
    const fn = vi.fn(() => s.quantity * s.price);
    const total = computed(fn);
    expect([total.value, total.value]).toEqual([30, 30]);
    expect(fn).toHaveBeenCalledTimes(1);
    s.quantity = 3;
    expect(total.value).toBe(45);
    expect(() => ((total as any).value = 1)).toThrow(TypeError);
  });

  it("drops inactive branches", async () => {
    const s = state({ useA: true, a: 1, b: 10 });
    const fn = vi.fn(() => (s.useA ? s.a : s.b));
    const value = computed(fn);
    const seen: number[] = [];
    effect(() => void seen.push(value.value));
    s.useA = false;
    await settled();
    fn.mockClear();
    s.a = 2;
    await settled();
    expect(fn).not.toHaveBeenCalled();
    s.b = 11;
    await settled();
    expect(seen).toEqual([1, 10, 11]);
  });

  it("has no glitches in a diamond, and stops at unchanged results", async () => {
    const s = state({ n: 1 });
    const double = computed(() => s.n * 2);
    const triple = computed(() => s.n * 3);
    const odd = computed(() => s.n % 2);
    const sums: number[] = [];
    const parity = vi.fn(() => void odd.value);
    effect(() => void sums.push(double.value + triple.value));
    effect(parity);
    s.n = 3;
    await settled();
    expect(sums).toEqual([5, 15]);
    expect(parity).toHaveBeenCalledTimes(1);
  });

  it("reports cycles instead of hanging", () => {
    const a: { readonly value: number } = computed(() => b.value + 1);
    const b: { readonly value: number } = computed(() => a.value + 1);
    expect(() => a.value).toThrow(/depends on itself/);
  });

  it("recovers after an error", () => {
    const s = state({ n: 0 });
    const inverse = computed(() => {
      if (!s.n) throw new Error("zero");
      return 1 / s.n;
    });
    expect(() => inverse.value).toThrow("zero");
    s.n = 2;
    expect(inverse.value).toBe(0.5);
  });

  it("rejects writes and creation of state", () => {
    const s = state({ n: 0 });
    expect(() => computed(() => s.n++).value).toThrow(/cannot change while/);
    expect(() => computed(() => state({})).value).toThrow(/cannot be created while/);
    expect(s.n).toBe(0);
  });
});

describe("effect", () => {
  it("groups synchronous changes into one run", async () => {
    const s = state({ a: 1, b: 1 });
    const seen: string[] = [];
    effect(() => void seen.push(`${s.a}${s.b}`));
    s.a = 2;
    s.b = 2;
    expect(seen).toEqual(["11"]);
    await settled();
    expect(seen).toEqual(["11", "22"]);
  });

  it("cleans up before each run and when stopped, once", async () => {
    const s = state({ n: 1 });
    const log: string[] = [];
    const stop = effect(() => {
      const n = s.n;
      onCleanup(() => void log.push(`extra ${n}`));
      log.push(`run ${n}`);
      return () => void log.push(`clean ${n}`);
    });
    s.n = 2;
    await settled();
    stop();
    stop();
    s.n = 3;
    await settled();
    expect(log).toEqual(["run 1", "clean 1", "extra 1", "run 2", "clean 2", "extra 2"]);
  });

  it("stops nested effects with their parent", async () => {
    const s = state({ n: 0 });
    const inner = vi.fn(() => void s.n);
    const stop = effect(() => void effect(inner));
    await settled();
    expect(inner).toHaveBeenCalledTimes(1);
    stop();
    s.n++;
    await settled();
    expect(inner).toHaveBeenCalledTimes(1);
  });

  it("bounds self-triggering effects without affecting others", async () => {
    const s = state({ n: 0, other: 0 });
    let seen = 0;
    effect(() => void (s.n = s.n + 1));
    effect(() => void (seen = s.other));
    s.other = 7;
    await settled();
    expect(errors[0]).toMatch(/Effect stopped after 100 runs in one update/);
    expect(seen).toBe(7);
  });

  it("isolates errors and recovers on the next change", async () => {
    const s = state({ n: 0 });
    const seen: number[] = [];
    const other: number[] = [];
    effect(() => {
      if (s.n === 1) throw new Error("bad");
      seen.push(s.n);
    });
    effect(() => void other.push(s.n));
    s.n = 1;
    await settled();
    s.n = 2;
    await settled();
    expect(errors).toEqual(["[axiom] Effect failed: bad"]);
    expect(seen).toEqual([0, 2]);
    expect(other).toEqual([0, 1, 2]);
  });

  it("requires an owner for onCleanup", () => {
    expect(() => onCleanup(() => {})).toThrow(/during component setup/);
  });
});

it("agrees with a plain model under random dependency changes", async () => {
  let seed = 7;
  const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
  const s = state({ v: Array.from({ length: 8 }, (_, i) => i), pick: 0 });
  const first = (i: number) => (s.v[i]! % 2 ? s.v[i + 1]! : s.pick) + i;
  const layer1 = Array.from({ length: 6 }, (_, i) => computed(() => first(i)));
  const layer2 = Array.from({ length: 4 }, (_, i) => computed(() => layer1[(i + s.pick) % 6]!.value - layer1[i]!.value));
  const direct = () => s.v[s.pick]! + s.v[(s.pick + 3) % 8]!;
  const seen: number[] = [];
  effect(() => void (seen[0] = layer2.reduce((sum, c) => sum + c.value, 0)));
  effect(() => void (seen[1] = direct()));
  for (let step = 0; step < 500; step++) {
    if (random(3)) s.v[random(8)] = random(50);
    else s.pick = random(8);
    await settled();
    expect(seen[0]).toBe([0, 1, 2, 3].reduce((sum, i) => sum + first((i + s.pick) % 6) - first(i), 0));
    expect(seen[1]).toBe(direct());
  }
});
