import { beforeEach, describe, expect, it, vi } from "vitest";
import { component, computed, each, effect, html, mount, onCleanup, settled, state, store, when, type Renderable } from "axiomjs";
import { inspect } from "axiomjs/devtools";
import { render } from "./helpers";

const Counter = component<{ label: string; onChange?: (value: number) => void }>(function Counter(props) {
  const count = state({ value: 0 });
  return () => html`
    <label>${props.label}: ${count.value}</label>
    <button @click=${() => {
      count.value++;
      props.onChange?.(count.value);
    }}>+</button>
  `;
});

describe("composition", () => {
  it("keeps independent state, reacts to inputs and reports output", async () => {
    const parent = state({ label: "First" });
    const onChange = vi.fn();
    const App = component(() => () => html`${Counter({ label: parent.label, onChange })}${Counter({ label: "Second" })}`);
    const { all } = render(App);
    const labels = () => all("label").map((x) => x.textContent);
    expect(labels()).toEqual(["First: 0", "Second: 0"]);
    all("button")[0]!.click();
    await settled();
    expect(labels()).toEqual(["First: 1", "Second: 0"]);
    expect(onChange.mock.calls).toEqual([[1]]);
    const element = all("label")[0];
    parent.label = "Renamed";
    await settled();
    expect(labels()).toEqual(["Renamed: 1", "Second: 0"]);
    expect(all("label")[0]).toBe(element);
  });

  it("sets up once, and inputs are read-only", async () => {
    const parent = state({ n: 0 });
    const setup = vi.fn();
    let received!: { n: number };
    const Child = component<{ n: number }>((props) => {
      setup();
      received = props;
      return () => html`${props.n}`;
    });
    const { text } = render(component(() => () => html`<p>${Child({ n: parent.n })}</p>`));
    parent.n = 1;
    await settled();
    expect(text()).toBe("1");
    expect(setup).toHaveBeenCalledTimes(1);
    expect(() => (received.n = 5)).toThrow(/Component inputs are read-only/);
  });

  it("renders children, nothing, text and several nodes without wrappers", async () => {
    const Card = component<{ children: Renderable }>((props) => () => html`<article>${props.children}</article>`);
    const Empty = component(() => () => null);
    const Text = component(() => () => "text");
    const Two = component(() => () => html`<i>1</i><i>2</i>`);
    const s = state({ n: 1 });
    const { host } = render(component(() => () => html`<div>${Card({ children: html`<b>${s.n}</b>` })}${Empty()}${Text()}${Two()}</div>`));
    expect(host.innerHTML).toBe("<div><article><b>1</b></article>text<i>1</i><i>2</i></div>");
    const b = host.querySelector("b");
    s.n = 2;
    await settled();
    expect(b!.textContent).toBe("2");
    expect(host.querySelector("b")).toBe(b);
  });

  it("only re-renders components that read what changed", async () => {
    const s = state({ a: 0, b: 0 });
    const renders = { a: 0, b: 0, app: 0 };
    const A = component(() => () => (renders.a++, html`<p>${s.a}</p>`));
    const B = component(() => () => (renders.b++, html`<p>${s.b}</p>`));
    render(component(() => () => (renders.app++, html`${A()}${B()}`)));
    s.a++;
    await settled();
    expect(renders).toEqual({ a: 2, b: 1, app: 1 });
  });
});

describe("lifecycle", () => {
  it("runs effects after mounting, with the DOM available", () => {
    let connected = false;
    const App = component(() => {
      let element!: HTMLElement;
      effect(() => void (connected = element.isConnected));
      return () => html`<p ref=${(el: HTMLElement) => (element = el)}>hi</p>`;
    });
    render(App);
    expect(connected).toBe(true);
  });

  it("cleans up once on removal, and starts fresh when shown again", async () => {
    const s = state({ show: true, tick: 0 });
    const log: string[] = [];
    const Child = component(() => {
      const own = state({ n: 0 });
      onCleanup(() => void log.push("cleanup"));
      effect(() => {
        log.push(`effect ${s.tick}`);
        return () => void log.push("effect cleanup");
      });
      return () => html`<button @click=${() => own.n++}>${own.n}</button>`;
    });
    const { find, text } = render(component(() => () => html`${when(s.show, () => Child())}`));
    find("button").click();
    await settled();
    expect(text()).toBe("1");
    s.show = false;
    await settled();
    expect(text()).toBe("");
    expect(log).toEqual(["effect 0", "effect cleanup", "cleanup"]);
    s.tick++;
    await settled();
    expect(log).toHaveLength(3);
    s.show = true;
    await settled();
    expect(text()).toBe("0");
  });

  it("does not run a child whose parent removes it in the same update", async () => {
    const s = state({ user: { name: "A" } as { name: string } | null });
    const Child = component(() => () => html`${s.user!.name}`);
    const { errors, text } = render(component(() => () => html`${s.user ? Child() : "none"}`));
    s.user = null;
    await settled();
    expect(text()).toBe("none");
    expect(errors).toEqual([]);
  });

  it("unmounts one root without affecting another", async () => {
    const shared = state({ n: 0 });
    const App = component(() => () => html`<button @click=${() => shared.n++}>${shared.n}</button>`);
    const a = render(App);
    const b = render(App);
    const removed = a.find("button");
    a.dispose();
    a.dispose();
    expect(a.host.innerHTML).toBe("");
    removed.click();
    expect(shared.n).toBe(0);
    b.find("button").click();
    await settled();
    expect(b.text()).toBe("1");
    expect(removed.textContent).toBe("0");
  });

  it("can mount again after disposal, but not twice", () => {
    const host = document.createElement("div");
    const dispose = mount(Counter({ label: "x" }), host);
    expect(() => mount(Counter({ label: "y" }), host)).toThrow(/already hosts an application/);
    dispose();
    mount(Counter({ label: "y" }), host)();
  });

  it("explains invalid mounts", () => {
    expect(() => mount(component(() => () => ""), document.querySelector("#missing"))).toThrow(/received null/);
    expect(() => mount("x" as never, document.body)).toThrow(/needs a component/);
  });

  it("mounts in a shadow root", async () => {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const s = state({ on: false });
    const dispose = mount(component(() => () => html`${s.on ? html`<b>on</b>` : "off"}`), root);
    expect(root.innerHTML).toBe("off");
    s.on = true;
    await settled();
    expect(root.innerHTML).toBe("<b>on</b>");
    dispose();
    expect(root.innerHTML).toBe("");
  });
});

describe("errors", () => {
  it("isolates failures in setup, render, events, effects and cleanup", async () => {
    const s = state({ n: 0, show: true });
    const BadSetup = component(function BadSetup(): () => Renderable {
      throw new Error("setup!");
    });
    const BadRender = component(function BadRender() {
      return () => {
        if (s.n === 1) throw new Error("render!");
        return html`<i>${s.n}</i>`;
      };
    });
    const Bad = component(() => {
      onCleanup(() => {
        throw new Error("cleanup!");
      });
      effect(() => {
        if (s.n === 1) throw new Error("effect!");
      });
      return () => html`<button @click=${() => { throw new Error("click!"); }}></button>`;
    });
    const { errors, find, text } = render(component(() => () => html`${BadSetup()}${BadRender()}${when(s.show, () => Bad())}<b>${s.n}</b>`));
    expect(errors.splice(0)).toEqual(["[axiom] Component BadSetup setup failed: setup!"]);
    s.n = 1;
    await settled();
    expect(errors.splice(0)).toEqual(["[axiom] Component BadRender failed to render: render!", "[axiom] Effect failed: effect!"]);
    expect(text()).toBe("01");
    s.n = 2;
    await settled();
    expect(text()).toBe("22");
    find("button").click();
    expect(errors.splice(0)).toEqual(["[axiom] Event handler @click failed: click!"]);
    s.show = false;
    await settled();
    expect(errors).toEqual(["[axiom] Cleanup failed: cleanup!"]);
  });

  it("keeps every application updating when an error handler itself fails", async () => {
    const s = state({ n: 0 });
    const Bad = component(() => () => {
      if (s.n === 1) throw new Error("render!");
      return html`<i>${s.n}</i>`;
    });
    const reported: string[] = [];
    const onError = (event: ErrorEvent) => {
      event.preventDefault();
      reported.push(event.error.message);
    };
    addEventListener("error", onError);
    const host = document.createElement("div");
    const dispose = mount(Bad, host, { onError: () => { throw new Error("handler!"); } });
    const other = render(component(() => () => html`<b>${s.n}</b>`));
    try {
      s.n = 1;
      await settled();
      expect(other.text()).toBe("1");
      expect(reported).toEqual(["[axiom] Error handler failed: handler!"]);
      s.n = 2;
      await settled();
      expect(host.textContent).toBe("2");
      expect(other.text()).toBe("2");
      expect(render(component(() => () => html`<b>${s.n}</b>`)).text()).toBe("2");
    } finally {
      dispose();
      removeEventListener("error", onError);
    }
  });

  describe("in one application", () => {
    const s = state({ n: 0, items: ["a", "b", "c"] });
    const reported: string[] = [];
    const onError = (event: ErrorEvent) => {
      event.preventDefault();
      reported.push(event.error.message);
    };
    const nameless = () => Object.create(null);
    const Failing = component(() => () => {
      if (s.n === 1) throw nameless();
      return html`<i>${s.n}</i>`;
    });

    /** Updates twice, and expects another application to follow both times. */
    const expectOthersToFollow = async (change = () => {}) => {
      const other = render(component(() => () => html`<b>${s.n}</b>`));
      for (const n of [1, 2]) {
        s.n = n;
        if (n === 1) change();
        await settled();
        expect(other.text()).toBe(String(n));
      }
    };

    beforeEach(() => {
      s.n = 0;
      s.items = ["a", "b", "c"];
      reported.length = 0;
      addEventListener("error", onError);
      return () => removeEventListener("error", onError);
    });

    it("contains a thrown value that cannot become text", async () => {
      const { errors, text } = render(Failing);
      await expectOthersToFollow();
      expect(errors).toEqual(["[axiom] Component failed to render: a value that cannot be shown as text"]);
      expect(text()).toBe("2");
    });

    it("contains such a value from the error handler", async () => {
      const host = document.createElement("div");
      const dispose = mount(Failing, host, { onError: () => { throw nameless(); } });
      await expectOthersToFollow();
      expect(reported).toEqual(["[axiom] Error handler failed: a value that cannot be shown as text"]);
      dispose();
    });

    it("contains a list whose elements something else removed", async () => {
      const { errors, all } = render(component(() => () => html`<ul>${each(s.items, (x) => x, (x) => html`<li>${x}</li>`)}</ul>`));
      all("li")[2]!.remove();
      await expectOthersToFollow(() => s.items.splice(2, 0, "new"));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(/^\[axiom\] Update failed: /);
    });

    it("survives a page whose own error reporting fails", async () => {
      const original = globalThis.reportError;
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      globalThis.reportError = () => { throw new Error("monitor!"); };
      try {
        const host = document.createElement("div");
        const dispose = mount(Failing, host);
        await expectOthersToFollow();
        expect(logged).toHaveBeenCalledTimes(1);
        dispose();
      } finally {
        globalThis.reportError = original;
        logged.mockRestore();
      }
    });

    describe("that keeps causing its own updates", () => {
      const own = state({ n: 0 });
      let runs = 0;
      /** Without a limit these would never end, so the tests have their own. */
      const again = () => {
        if (own.n && ++runs < 1000) own.n++;
      };
      const failing = () => {
        if (own.n) throw new Error("again");
        return "";
      };
      const child = (setup: () => void) => component(() => (setup(), () => ""));
      const keyed = (Child: ReturnType<typeof child>) => component(() => () => html`${each([own.n], (n) => n, () => Child())}`);
      const onPageError = () => again();
      const Recursive = component(() => {
        const nest = () => effect(() => {
          if (own.n && ++runs < 1000) nest();
        });
        nest();
        return () => "";
      });

      const cases: [name: string, app: () => Parameters<typeof mount>[0], onError?: () => void][] = [
        ["the setup of a child", () => keyed(child(again))],
        ["the cleanup of a child", () => keyed(child(() => onCleanup(again)))],
        ["a ref", () => component(() => () => html`${each([own.n], (n) => n, () => html`<i ref=${(element: Element | null) => void (element && again())}></i>`)}`)],
        ["an effect", () => component(() => (effect(again), () => ""))],
        ["effects that create effects", () => Recursive],
        ["the error handler of a view", () => component(() => failing), again],
        ["the error handler of an effect", () => component(() => (effect(() => void failing()), () => "")), again],
        ["the page, told of an error", () => component(() => failing)],
      ];

      it.each(cases)("is stopped when the cause is %s", async (name, app, onError) => {
        own.n = runs = 0;
        const page = name.startsWith("the page");
        if (page) addEventListener("error", onPageError);
        const errors: string[] = [];
        const host = document.createElement("div");
        const dispose = mount(app(), host, page ? {} : { onError: (error) => (errors.push(error.message), onError?.()) });
        // Another application that only shows the value must end with the last one, and keep its own error handler.
        const reader = render(component(() => () => html`<b>${own.n}</b>`));
        const neighbour = render(component(() => () => {
          if (own.n > 50) throw new Error("mine");
          return "";
        }));
        try {
          await expectOthersToFollow(() => own.n++);
          expect(runs).toBeGreaterThan(90);
          expect(runs).toBeLessThan(110);
          expect((page ? reported : errors).filter((message) => message.includes("stopped after 100 runs in one update"))).toHaveLength(1);
          expect(reader.text()).toBe(String(own.n));
          if (own.n > 50) expect(neighbour.errors).toContain("[axiom] Component failed to render: mine");
          expect(neighbour.errors.join()).not.toMatch(/stopped/);
          // The limit belongs to one update.
          const before = runs;
          own.n++;
          await settled();
          expect(runs).toBeGreaterThan(before);
        } finally {
          removeEventListener("error", onPageError);
          own.n = 0;
          dispose();
        }
      });
    });
  });

  it("explains lifecycle mistakes", async () => {
    const { errors } = render(component(() => () => html`${component(() => () => (state({ n: 1 }), ""))()}${component((() => html``) as never)()}`));
    expect(errors[0]).toMatch(/state\(\) cannot be created while rendering/);
    expect(errors[1]).toMatch(/setup must return a render function/);
  });

  it("rejects state changes while rendering", () => {
    const s = state({ n: 0 });
    const { errors } = render(component(() => () => html`${s.n++}`));
    expect(errors[0]).toMatch(/cannot change while rendering/);
  });
});

describe("shared state", () => {
  it("updates every reader of a store, together with local state", async () => {
    const cart = store({
      state: { items: [] as string[] },
      actions: {
        add(draft, id: string) {
          draft.items.push(id);
        },
        clear(draft) {
          draft.items = [];
        },
      },
    });
    const count = computed(() => cart.items.length);
    const Badge = component(() => () => html`<b>${count.value}</b>`);
    const List = component(() => {
      const own = state({ suffix: "!" });
      return () => html`<ul>${each(cart.items, (x) => x, (x) => html`<li>${x}${own.suffix}</li>`)}</ul><button @click=${cart.clear}></button>`;
    });
    const { text, find } = render(component(() => () => html`${Badge()}${List()}`));
    cart.add("a");
    cart.add("b");
    await settled();
    expect(text()).toBe("2a!b!");
    find("button").click();
    await settled();
    expect(text()).toBe("0");
  });
});

describe("inspect", () => {
  it("shows the component tree, local state and updates, until stopped", async () => {
    const inspector = inspect();
    const { host, all } = render(component(function App() {
      return () => html`<div>${each([1, 2], (n) => n, (n) => Counter({ label: `c${n}` }))}</div>`;
    }));
    all("button")[1]!.click();
    await settled();
    expect(inspector.tree(host)).toEqual([
      {
        name: "App",
        props: {},
        state: [],
        children: [
          { name: "Counter", props: { label: "c1" }, state: [{ value: 0 }], children: [] },
          { name: "Counter", props: { label: "c2" }, state: [{ value: 1 }], children: [] },
        ],
      },
    ]);
    expect(inspector.updates.slice(-2)).toEqual([
      { type: "change", name: "value" },
      { type: "render", name: "Counter" },
    ]);
    expect(() => inspect()).toThrow(/already active/);
    inspector.stop();
    const before = inspector.updates.length;
    all("button")[0]!.click();
    await settled();
    expect(inspector.updates).toHaveLength(before);
  });
});
