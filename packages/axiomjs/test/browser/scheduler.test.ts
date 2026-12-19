/**
 * The rules of the update loop. Every loop here has a cap of its own, so that a
 * missing limit fails a test instead of hanging it.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bind, component, computed, each, effect, html, mount, onCleanup, resource, settled, state, type Component } from "axiomjs";
import { render } from "./helpers";

const CAP = 5000;
/** The rounds one application may cause, and a few more for the report itself. */
const LIMIT = 1010;
const STOPPED = /Application stopped in round/;
const stops = (errors: string[]) => errors.filter((message) => STOPPED.test(message)).length;

const page: string[] = [];
let onPageError: (() => void) | undefined;
const listener = (event: ErrorEvent) => {
  event.preventDefault();
  page.push(event.message);
  onPageError?.();
};
beforeEach(() => {
  page.length = 0;
  onPageError = undefined;
  addEventListener("error", listener);
});
afterEach(() => removeEventListener("error", listener));

type Own = { n: number; on: boolean };
const keyed = (own: Own, setup: () => void) => {
  const Child = component(() => {
    setup();
    return () => "";
  });
  return component(() => () => html`${each([own.on ? own.n : -1], (n) => n, () => Child())}`);
};
/** Every way in which an application's own code can keep an update going. */
const loops: Record<string, (own: Own, again: () => void) => Component> = {
  "effect": (_, again) => component(() => (effect(again), () => "")),
  "effect through a computed value": (own, again) => component(() => {
    const double = computed(() => own.n * 2);
    effect(() => void (double.value, again()));
    return () => "";
  }),
  "two effects": (own, again) => {
    const copy = state({ n: 0 });
    return component(() => {
      effect(() => void (copy.n = own.n));
      effect(() => void (copy.n, again()));
      return () => "";
    });
  },
  "nested effect": (own, again) => component(() => (effect(() => void (own.n, effect(again))), () => "")),
  "cleanup of an effect": (own, again) => {
    const copy = state({ n: 0 });
    return component(() => {
      effect(() => (void copy.n, again));
      effect(() => void (own.on && (copy.n = own.n)));
      return () => "";
    });
  },
  "setup of a child": (own, again) => keyed(own, again),
  "cleanup of a child": (own, again) => keyed(own, () => onCleanup(again)),
  "ref": (own, again) => component(() => () => html`${each([own.on ? own.n : -1], (n) => n, () => html`<i ref=${(e: Element | null) => void (e && again())}></i>`)}`),
};

describe("endless updates", () => {
  const check = async (make: (own: Own, again: () => void) => Component, options: "handler" | "page" | "both" | "none" = "none") => {
    const own = state({ n: 1, on: false, other: 0 });
    let runs = 0;
    const again = () => {
      if (own.on && runs < CAP) {
        runs++;
        own.n++;
      }
    };
    const received: string[] = [];
    const onError = (error: Error) => {
      received.push(error.message);
      if (options === "handler" || options === "both") again();
    };
    if (options === "page" || options === "both") onPageError = again;
    const dispose = mount(make(own, again), document.createElement("div"), options === "page" ? {} : { onError });
    const other = render(component(() => {
      const seen = state({ n: 0 });
      const n = computed(() => own.n);
      effect(() => void (seen.n = n.value));
      return () => html`${own.n} ${seen.n} ${own.other}`;
    }));
    await settled();

    // It ends, is reported once to its own application, and whoever follows is complete.
    own.on = true;
    await settled();
    expect(runs).toBeGreaterThan(400);
    expect(runs).toBeLessThanOrEqual(LIMIT);
    expect(stops(options === "page" ? page : received)).toBe(1);
    if (options !== "page") expect(stops(page)).toBe(0);
    expect(other.errors).toEqual([]);
    expect(other.text()).toBe(`${own.n} ${own.n} 0`);

    // A change that does not concern it does not start it again.
    const before = runs;
    own.other++;
    await settled();
    await new Promise((done) => setTimeout(done, 5));
    expect(runs).toBe(before);
    expect(other.text()).toBe(`${own.n} ${own.n} 1`);

    // A change of what it reads does, within a new limit.
    runs = 0;
    own.n++;
    await settled();
    expect(runs).toBeGreaterThan(0);
    expect(runs).toBeLessThanOrEqual(LIMIT);

    // Removing it releases the rest.
    runs = 0;
    onPageError = undefined;
    own.on = false;
    dispose();
    own.n++;
    await settled();
    expect(runs).toBe(0);
    expect(other.text()).toBe(`${own.n} ${own.n} 1`);
  };
  it.each(Object.keys(loops))("ends a loop of: %s", (kind) => check(loops[kind]!), 20_000);
  const failing = (own: Own) => component(() => () => {
    if (own.on && own.n) throw new Error("again");
    return "";
  });
  it.each(["handler", "page", "both"] as const)("ends a loop of errors through: %s", (where) => check(failing, where), 20_000);

  it("ends work that multiplies: effects", async () => {
    const s = state({ on: false });
    let runs = 0;
    const app = render(component(() => {
      const nest = () => effect(() => {
        if (s.on && runs < 400_000) {
          runs++;
          nest();
          nest();
        }
      });
      nest();
      return () => "";
    }));
    s.on = true;
    await settled();
    expect(runs).toBeLessThanOrEqual(200_000);
    expect(stops(app.errors)).toBe(1);
  }, 30_000);

  it("ends work that multiplies: list entries", async () => {
    const s = state({ items: [0] });
    let made = 0;
    const Entry = component(() => {
      if (made && made < 400_000) {
        made++;
        s.items.push(s.items.length, s.items.length + 1);
      }
      return () => "";
    });
    const app = render(component(() => () => html`${each(s.items, (x) => x, () => Entry())}`));
    made = 1;
    s.items.push(1);
    await settled();
    expect(made).toBeLessThan(400_000);
    expect(stops(app.errors)).toBe(1);
  }, 30_000);

  it("ends applications that mount applications", async () => {
    const s = state({ on: false });
    let mounted = 0;
    const errors: string[] = [];
    const disposals: (() => void)[] = [];
    const App: Component = component(() => {
      effect(() => {
        if (s.on && mounted < 4 * CAP) {
          mounted++;
          disposals.push(mount(App, document.createElement("div"), { onError: (error) => errors.push(error.message) }));
        }
      });
      return () => "";
    });
    render(App);
    s.on = true;
    await settled();
    expect(mounted).toBeLessThanOrEqual(CAP);
    for (const dispose of disposals) dispose();
  }, 20_000);

  it("ends a loop through two applications, and a third stays complete", async () => {
    const s = state({ a: 0, b: 0 });
    let runs = 0;
    const one = render(component(() => (effect(() => void (s.a && runs++ < CAP && (s.b = s.a + 1))), () => "")));
    const two = render(component(() => (effect(() => void (s.b && runs++ < CAP && (s.a = s.b + 1))), () => "")));
    const third = render(component(() => () => html`${s.a} ${s.b}`));
    s.a = 1;
    await settled();
    expect(runs).toBeLessThanOrEqual(2 * LIMIT);
    expect(stops([...one.errors, ...two.errors])).toBeGreaterThanOrEqual(1);
    expect(third.errors).toEqual([]);
    expect(third.text()).toBe(`${s.a} ${s.b}`);
  }, 20_000);
});

describe("loops across separate updates", () => {
  // Nothing inside an application connects these updates, so they are not stopped; the page must stay alive.
  it.each(["promise", "resource"])("gives the browser its turn during a loop through a %s", async (kind) => {
    const s = state({ n: 0 });
    let runs = 0;
    const step = () => s.n && runs < CAP && (runs++, true);
    const dispose = render(component(() => {
      if (kind === "promise") effect(() => void (step() && Promise.resolve().then(() => s.n++)));
      else {
        const loaded = resource(async () => s.n);
        effect(() => void (loaded.data !== undefined && step() && s.n++));
      }
      return () => "";
    })).dispose;
    await settled();
    let atTimer = -1;
    setTimeout(() => (atTimer = runs));
    s.n++;
    await expect.poll(() => atTimer, { timeout: 5000 }).toBeGreaterThan(-1);
    expect(atTimer).toBeLessThan(CAP);
    dispose();
  }, 20_000);
});

describe("ordinary work", () => {
  it("updates an entry that its list has updated already, and that changes again in the same round", async () => {
    const s = state({ items: [{ id: 1 }], x: 0 });
    const Writer = component(() => (s.x++, () => ""));
    const app = render(component(() => () => html`${each(s.items, (item) => item.id, (item) => html`${s.x}${item.id > 1 ? Writer() : ""};`)}`));
    s.x = 5;
    s.items = [{ id: 1 }, { id: 2 }];
    await settled();
    expect([app.text(), app.errors]).toEqual(["6;6;", []]);
    s.x = 9;
    await settled();
    expect(app.text()).toBe("9;9;");
  });

  it("completes a chain of 900 effects", async () => {
    const s = state({ v: Array.from({ length: 901 }, () => ({ n: 0 })) });
    const app = render(component(() => {
      for (let i = 0; i < 900; i++) effect(() => void (s.v[i + 1]!.n = s.v[i]!.n));
      return () => html`${s.v[900]!.n}`;
    }));
    await settled();
    s.v[0]!.n = 7;
    await settled();
    expect(app.text()).toBe("7");
    expect(app.errors).toEqual([]);
  }, 20_000);

  it("reports a chain beyond the limit, and completes it at the next change", async () => {
    const s = state({ v: Array.from({ length: 1501 }, () => ({ n: 0 })), other: 0 });
    const app = render(component(() => {
      for (let i = 0; i < 1500; i++) effect(() => void (s.v[i + 1]!.n = s.v[i]!.n));
      return () => html`${s.v[1500]!.n} ${s.other}`;
    }));
    await settled();
    s.v[0]!.n = 7;
    await settled();
    expect(stops(app.errors)).toBe(1);
    expect(app.text()).toBe("0 0");
    s.other++;
    await settled();
    expect(app.text()).toBe("7 1");
    expect(stops(app.errors)).toBe(1);
  }, 20_000);

  it("completes 20,000 entries that appear at once, each with two effects", async () => {
    const s = state({ items: [] as number[] });
    let ran = 0;
    const Entry = component(() => {
      effect(() => void ran++);
      effect(() => void ran++);
      return () => html`<i></i>`;
    });
    const app = render(component(() => () => html`${each(s.items, (x) => x, () => Entry())}`));
    s.items = Array.from({ length: 20_000 }, (_, i) => i);
    await settled();
    expect(app.all("i")).toHaveLength(20_000);
    expect(ran).toBe(40_000);
    expect(app.errors).toEqual([]);
  }, 30_000);
});

describe("stopped applications", () => {
  it("sends an error of another application to its own handler", async () => {
    const s = state({ n: 0, bad: false });
    const loop = mount(component(() => () => {
      if (s.n && s.n < CAP) throw new Error("again");
      return "";
    }), document.createElement("div"), { onError: () => {
      s.n++;
      if (s.n > 500) s.bad = true;
    } });
    const other = render(component(() => () => {
      if (s.bad) throw new Error("mine");
      return "";
    }));
    s.n++;
    await settled();
    expect(other.errors).toEqual([expect.stringContaining("mine")]);
    expect(page).toEqual([]);
    loop();
  }, 20_000);

  it("is not started again by the report of its stop, even while other applications continue", async () => {
    const s = state({ n: 0 });
    let runs = 0;
    const dispose = mount(component(() => (effect(() => void (s.n && runs++ < CAP && s.n++)), () => "")), document.createElement("div"), { onError: () => s.n++ });
    const other = render(component(() => () => html`${s.n}`));
    s.n++;
    await settled();
    expect(runs).toBeLessThanOrEqual(LIMIT);
    expect(other.text()).toBe(String(s.n));
    dispose();
  }, 20_000);

  it("hears of a change behind a computed value, and runs effects that had not run", async () => {
    const s = state({ loop: 0, on: true, n: 0 });
    const seen: number[] = [];
    const Late = component(() => (effect(() => void seen.push(s.n)), () => ""));
    const app = render(component(() => {
      const double = computed(() => s.n * 2);
      const copy = state({ n: 0 });
      effect(() => void (s.loop && s.on && s.loop < CAP && s.loop++));
      effect(() => void (void s.loop, copy.n = double.value));
      return () => html`${copy.n}${each([s.loop], (n) => n, () => Late())}`;
    }));
    s.loop = 1;
    await settled();
    expect(stops(app.errors)).toBe(1);
    const ran = seen.length;
    s.on = false;
    await settled();
    expect(seen.length).toBeGreaterThan(ran);
    s.n = 21;
    await settled();
    expect(app.text()).toBe("42");
    expect(seen.at(-1)).toBe(21);
    expect(stops(app.errors)).toBe(1);
  }, 20_000);

  it("continues only at a change that reaches it: an effect stopped before its first run has read nothing yet", async () => {
    const s = state({ n: 0, on: true, other: 0 });
    const app = render(component(() => {
      effect(() => void (s.n && effect(() => void (s.on && s.n < CAP && s.n++))));
      return () => html`${s.n} ${s.other}`;
    }));
    s.n = 1;
    await settled();
    expect(stops(app.errors)).toBe(1);
    s.on = false;
    s.other++;
    await settled();
    expect(app.text()).toBe(`${s.n} 1`);
    expect(stops(app.errors)).toBe(1);
  }, 20_000);

  it("cleans up once when removed while stopped, and the place can be used again", async () => {
    const s = state({ n: 0 });
    let cleaned = 0;
    let runs = 0;
    const host = document.createElement("div");
    const App = component(() => {
      onCleanup(() => void cleaned++);
      effect(() => void (s.n && s.n < CAP && (runs++, s.n++)));
      return () => html`${s.n}`;
    });
    const dispose = mount(App, host, { onError: () => {} });
    s.n = 1;
    await settled();
    dispose();
    expect([cleaned, host.childNodes.length]).toEqual([1, 0]);
    runs = 0;
    s.n = 9000;
    await settled();
    expect(runs).toBe(0);
    mount(App, host)();
    expect(cleaned).toBe(2);
  }, 20_000);
});

/** Found by the independent review of the first version. */
describe("applications beside a busy one", () => {
  const cells = (length: number) => state({ v: Array.from({ length: length + 1 }, () => ({ n: 0 })) });
  const chain = (s: { v: { n: number }[] }, length: number) => component(() => {
    for (let i = 0; i < length; i++) effect(() => void (s.v[i + 1]!.n = s.v[i]!.n));
    return () => html`${s.v[length]!.n}`;
  });
  const loop = (s: { n: number }, cap = CAP) => component(() => (effect(() => void (s.n && s.n < cap && s.n++)), () => ""));
  const turn = (ms = 0) => new Promise((done) => setTimeout(done, ms));

  it("completes a large list that an effect loads", async () => {
    const s = state({ go: 0, items: [] as number[] });
    let ran = 0;
    const Entry = component(() => {
      effect(() => void ran++);
      effect(() => void ran++);
      return () => html`<i></i>`;
    });
    const app = render(component(() => {
      effect(() => void (s.go && (s.items = Array.from({ length: 20_000 }, (_, i) => i))));
      return () => html`${each(s.items, (x) => x, () => Entry())}`;
    }));
    s.go = 1;
    await settled();
    expect([app.all("i").length, ran, app.errors]).toEqual([20_000, 40_000, []]);
  }, 30_000);

  it("completes a long chain that renders new rows in every round", async () => {
    const s = state({ n: 0 });
    const app = render(component(() => {
      effect(() => void (s.n && s.n < 600 && s.n++));
      return () => html`${each(Array.from({ length: 100 }, (_, i) => s.n * 1000 + i), (x) => x, (x) => html`<i>${x}</i>`)}`;
    }));
    s.n = 1;
    await settled();
    expect([app.find("i").textContent, app.errors]).toEqual(["600000", []]);
  }, 30_000);

  it.each([600, CAP])("keeps a follower with rows, children, copies and computed values complete: %s rounds", async (cap) => {
    const s = state({ n: 0 });
    const Kid = component((props: { x: number }) => {
      const copy = state({ x: 0 });
      effect(() => void (copy.x = props.x));
      return () => html`${copy.x}`;
    });
    const follower = () => render(component(() => {
      const copy = state({ n: 0 });
      const sum = computed(() => s.n + copy.n);
      effect(() => void (copy.n = s.n));
      return () => html`${sum.value} ${each([s.n], (x) => x, (x) => Kid({ x }))} ${each(Array.from({ length: 30 }, (_, i) => s.n * 100 + i), (x) => x, () => "")}`;
    }));
    // One is created before the loop and one after, as the order of creation decides who runs first.
    const before = follower();
    const leader = render(loop(s, cap));
    const after = follower();
    s.n = 1;
    await settled();
    expect(stops(leader.errors)).toBe(cap === CAP ? 1 : 0);
    for (const each of [before, after]) expect([each.text(), each.errors]).toEqual([`${s.n * 2} ${s.n}`, []]);
  }, 30_000);

  it("is not started again by its own select options", async () => {
    const s = state({ n: 0, v: "a" });
    const app = render(component(() => {
      effect(() => void (s.n && s.n < 20_000 && s.n++));
      return () => html`<select bind:value=${bind(s, "v")}>${each([s.n], (x) => x, (x) => html`<option>${x}</option>`)}</select>`;
    }));
    s.n = 1;
    await settled();
    const { n } = s;
    await turn(100);
    expect([s.n, stops(app.errors)]).toEqual([n, 1]);
    expect(n).toBeLessThanOrEqual(LIMIT);
  }, 20_000);

  it("shows an application that a looping one mounts, also in its place", async () => {
    const s = state({ n: 0 });
    const errors: string[] = [];
    const onError = (error: Error) => errors.push(error.message);
    const hosts = [document.createElement("div"), document.createElement("div")];
    let other: (() => void) | undefined;
    const View = component(() => () => html`${s.n}`);
    const Fallback = component(() => {
      const own = state({ text: "initial" });
      effect(() => void (own.text = "ready"));
      return () => html`${own.text}`;
    });
    const Loop = component(() => {
      effect(() => void (s.n && (other ??= mount(View, hosts[0]!, { onError }))));
      effect(() => void (s.n && s.n < CAP && s.n++));
      return () => "";
    });
    let dispose = mount(Loop, hosts[1]!, { onError: () => {
      dispose();
      dispose = mount(Fallback, hosts[1]!, { onError });
    } });
    s.n = 1;
    await settled();
    expect([hosts[0]!.textContent, hosts[1]!.textContent, errors]).toEqual([String(s.n), "ready", []]);
    dispose();
    other!();
  }, 20_000);

  it("treats separate changes as separate, while something else takes long", async () => {
    const [a, b] = [cells(900), cells(900)];
    const list = state({ items: [] as number[] });
    const long = render(component(() => {
      const [First, Second] = [chain(a, 900), chain(b, 900)];
      return () => html`${First()} ${Second()}`;
    }));
    const other = render(component(() => () => html`${each(list.items, (x) => x, () => html`<i></i>`)}`));
    await settled();
    a.v[0]!.n = 7;
    while (!a.v[150]!.n) await turn();
    b.v[0]!.n = 8;
    list.items = [1];
    await Promise.resolve();
    list.items = Array.from({ length: 10_000 }, (_, i) => i);
    await settled();
    expect([long.text(), long.errors]).toEqual(["7 8", []]);
    expect([other.all("i").length, other.errors]).toEqual([10_000, []]);
  }, 30_000);

  it("continues a stopped application at a later change through another, while a third takes long", async () => {
    const s = cells(900);
    const t = state({ n: 0, on: true, x: 0, y: 0 });
    const stopped = render(component(() => {
      effect(() => {
        const nest = () => void (t.on && t.n && (effect(nest), effect(nest)));
        effect(nest);
      });
      return () => html`${t.y}`;
    }));
    const between = render(component(() => (effect(() => void (t.y = t.x)), () => "")));
    const long = render(chain(s, 900));
    await settled();
    t.n = 1;
    s.v[0]!.n = 7;
    while (!stopped.errors.length) await turn();
    t.on = false;
    t.x = 5;
    await settled();
    expect([stopped.text(), stops(stopped.errors), between.errors, long.text()]).toEqual(["5", 1, [], "7"]);
  }, 30_000);

  it("does not resolve settled() early inside an update that takes turns", async () => {
    const s = cells(900);
    let inside: Promise<number> | undefined;
    const app = render(component(() => {
      effect(() => void (s.v[0]!.n && (inside ??= settled().then(() => s.v[900]!.n))));
      const Chain = chain(s, 900);
      return () => Chain();
    }));
    await settled();
    s.v[0]!.n = 7;
    await settled();
    expect([await inside, app.errors]).toEqual([7, []]);
  }, 20_000);
});

// --- Generated graphs, compared with a model that has no scheduler ---------

const SEEDS = 60;
const APPS = 4;
const CELLS = 10;
const BOUND = 40;
type Edge = { app: number; from: number; to: number; kind: number };

describe("generated graphs", () => {
  it(`agree with a plain model, with loops and removals, for ${SEEDS} seeds`, async () => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      let at = seed * 7919;
      const random = (n: number) => (at = (at * 16807) % 2147483647) % n;
      const s = state({ v: Array.from({ length: CELLS }, (_, id) => ({ id, n: 0 })), loop: { n: 1, on: false } });
      // Each edge raises one cell above another up to a bound, so any order of work has the same single result.
      let edges: Edge[] = Array.from({ length: 14 }, () => ({ app: random(APPS), from: random(CELLS), to: random(CELLS), kind: random(5) }));
      const model = Array.from({ length: CELLS }, () => 0);
      const solve = () => {
        for (let changed = true; changed; ) {
          changed = false;
          for (const { from, to } of edges) {
            const next = model[from]! && Math.min(model[from]! + 1, BOUND);
            if (next > model[to]!) {
              model[to] = next;
              changed = true;
            }
          }
        }
      };
      const raise = ({ from, to }: Edge, n = s.v[from]!.n) => {
        const next = n && Math.min(n + 1, BOUND);
        if (next > s.v[to]!.n) s.v[to]!.n = next;
      };
      const Setup = component((props: { edge: Edge }) => (raise(props.edge), () => ""));
      const Show = component((props: { n: number }) => {
        const n = computed(() => props.n);
        return () => html`${n.value},`;
      });
      let loopRuns = 0;
      const looping = random(APPS);
      const again = () => {
        if (s.loop.on && loopRuns < CAP) {
          loopRuns++;
          s.loop.n++;
        }
      };
      const names = Object.keys(loops);
      const Loop = loops[names[random(names.length)]!]!(s.loop, again);
      const apps = Array.from({ length: APPS }, (_, app) => render(component(() => {
        const mine = edges.filter((edge) => edge.app === app);
        for (const edge of mine) {
          if (edge.kind === 0) effect(() => raise(edge));
          if (edge.kind === 1) {
            const n = computed(() => s.v[edge.from]!.n);
            effect(() => raise(edge, n.value));
          }
          if (edge.kind === 2) effect(() => void (s.v[edge.from]!.n, effect(() => raise(edge))));
        }
        const copy = state({ n: 0 });
        const both = computed(() => s.loop.n + copy.n);
        effect(() => void (copy.n = s.loop.n));
        // Every view reads the switch, so that turning it reaches every application: see the test of a nested effect above.
        return () => html`${s.loop.on ? "" : ""}
          ${each(s.v, (cell) => cell.id, (cell) => Show({ n: cell.n }))}|${both.value / 2}|${app === looping ? Loop() : ""}
          ${each(mine.filter((edge) => edge.kind === 3), (edge) => mine.indexOf(edge), (edge) => html`${each([s.v[edge.from]!.n + s.v[edge.to]!.n * 100], (n) => n, () => Setup({ edge }))}`)}
          ${each(mine.filter((edge) => edge.kind === 4), (edge) => mine.indexOf(edge), (edge) => html`${each([s.v[edge.from]!.n + s.v[edge.to]!.n * 100], (n) => n, () => html`<i ref=${(e: Element | null) => void (e && raise(edge))}></i>`)}`)}
        `;
      })));
      const alive = new Set(apps.keys());
      const agree = (step: string, except = -1) => {
        expect(s.v.map((cell) => cell.n), `seed ${seed}, ${step}: state`).toEqual(model);
        for (const app of alive) {
          if (app === except) continue;
          expect(apps[app]!.text(), `seed ${seed}, ${step}: view ${app}`).toBe(`${model.map((n) => `${n},`).join("")}|${s.loop.n}|`);
        }
      };
      const change = () => {
        const cell = random(CELLS);
        model[cell] = Math.max(model[cell]!, 1 + random(BOUND));
        s.v[cell]!.n = model[cell]!;
        solve();
      };
      await settled();
      for (let step = 0; step < 3; step++) {
        change();
        if (random(2)) change();
        await settled();
        agree(`change ${step}`);
      }
      // Remove one application that does not loop: its edges end with it.
      const gone = (looping + 1 + random(APPS - 1)) % APPS;
      apps[gone]!.dispose();
      alive.delete(gone);
      edges = edges.filter((edge) => edge.app !== gone);
      change();
      await settled();
      agree("after removal");
      // The edges are settled, so only the loop has work left.
      s.loop.on = true;
      await settled();
      agree("with a loop", looping);
      expect(loopRuns, `seed ${seed}`).toBeLessThanOrEqual(LIMIT);
      for (const app of alive) expect(stops(apps[app]!.errors), `seed ${seed}: reports of ${app}`).toBe(app === looping ? 1 : 0);
      // Other applications keep working beside a stopped one; then the cause ends and everything agrees.
      s.loop.on = false;
      change();
      await settled();
      agree("after recovery");
      for (const app of alive) expect(apps[app]!.errors, `seed ${seed}`).toHaveLength(app === looping ? 1 : 0);
      for (const app of alive) apps[app]!.dispose();
    }
  }, 120_000);
});
