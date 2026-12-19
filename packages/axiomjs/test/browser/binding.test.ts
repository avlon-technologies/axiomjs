import { userEvent } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { bind, component, each, html, observe, settled, state, store, when, type View } from "axiomjs";
import { render, type } from "./helpers";

const show = (view: () => unknown) => render(component(() => view as never));

describe("one-way bindings", () => {
  it("renders nullish, boolean, empty and numeric values consistently", () => {
    const { host } = show(() => html`<p>${null}|${undefined}|${false}|${true}|${""}|${0}|${NaN}|${5n}</p>`);
    expect(host.textContent).toBe("|||||0|NaN|5");
  });

  it("distinguishes attributes, boolean attributes and properties", async () => {
    const s = state({ on: false, title: null as string | null, n: 1 });
    const { find } = show(() => html`
      <input disabled=${s.on} ?required=${s.on} title=${s.title} aria-pressed=${s.on} data-on=${s.on}
        class="a ${s.on && "b"} c${s.n}" .valueAsNumber=${s.n} type="number" style="color: ${s.on ? "red" : "blue"}">
    `);
    const input = find<HTMLInputElement>("input");
    expect([input.disabled, input.required, input.hasAttribute("title"), input.getAttribute("aria-pressed"), input.dataset.on]).toEqual([false, false, false, "false", "false"]);
    expect([input.className, input.value, input.style.color]).toEqual(["a  c1", "1", "blue"]);
    Object.assign(s, { on: true, title: "", n: 2 });
    await settled();
    expect([input.disabled, input.required, input.getAttribute("title"), input.getAttribute("aria-pressed"), input.dataset.on]).toEqual([true, true, "", "true", "true"]);
    expect([input.className, input.value, input.style.color]).toEqual(["a b c2", "2", "red"]);
  });

  it("changes only the affected nodes", async () => {
    const s = state({ a: "1", b: "x" });
    const { host } = show(() => html`<div><p>${s.a}</p><p title=${s.b}>static</p></div>`);
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((list) => records.push(...list));
    observer.observe(host, { subtree: true, childList: true, characterData: true, attributes: true });
    s.a = "2";
    await settled();
    records.push(...observer.takeRecords());
    observer.disconnect();
    expect(records.map((r) => r.type)).toEqual(["characterData"]);
  });

  it("switches between text, templates, components and nodes", async () => {
    const node = document.createElement("hr");
    const Child = component(() => () => html`<i>c</i>`);
    const views = [() => "text", () => html`<b>t</b>`, () => Child(), () => node, () => null, () => html`${"a"}${"b"}`, () => each([1, 2], (n) => n, (n) => html`<u>${n}</u>`), () => html``];
    const expected = ["text", "<b>t</b>", "<i>c</i>", "<hr>", "", "ab", "<u>1</u><u>2</u>", ""];
    const s = state({ i: 0 });
    const { host } = show(() => html`<p>[${views[s.i]!()}]</p>`);
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 0, 6, 2, 1, 5, 3, 0]) {
      s.i = i;
      await settled();
      expect(host.innerHTML).toBe(`<p>[${expected[i]}]</p>`);
    }
  });

  it("works inside tables, and svg attributes", async () => {
    const s = state({ rows: ["a"], r: 1 });
    const { host, find } = show(() => html`<table><tbody>${each(s.rows, (x) => x, (x) => html`<tr><td>${x}</td></tr>`)}</tbody></table><svg viewBox="0 0 ${s.r} 1"><circle r=${s.r}></circle></svg>`);
    s.rows.push("b");
    s.r = 2;
    await settled();
    expect(host.querySelectorAll("tbody > tr > td")).toHaveLength(2);
    expect([find("svg").getAttribute("viewBox"), find("circle").getAttribute("r")]).toEqual(["0 0 2 1", "2"]);
  });
});

describe("events", () => {
  it("calls the current handler once, with the native event", async () => {
    const s = state({ n: 1 });
    const calls: unknown[] = [];
    const { find } = show(() => html`<button @click=${(event: Event) => calls.push([s.n, event.type, event.currentTarget])} @my-Event=${() => calls.push("custom")}>${s.n}</button>`);
    const button = find("button");
    for (let i = 0; i < 5; i++) {
      s.n++;
      await settled();
    }
    button.click();
    button.dispatchEvent(new CustomEvent("my-Event"));
    expect(calls).toEqual([[6, "click", button], "custom"]);
  });

  it("stops after removal", async () => {
    const s = state({ on: true });
    const click = vi.fn();
    const { find } = show(() => html`${when(s.on, () => html`<button @click=${click}></button>`)}`);
    for (let i = 0; i < 3; i++) {
      const button = find("button");
      button.click();
      s.on = false;
      await settled();
      button.click();
      s.on = true;
      await settled();
    }
    expect(click).toHaveBeenCalledTimes(3);
  });
});

describe("two-way bindings", () => {
  it("connects text, textarea, checkbox, select, multiple select, radio and number", async () => {
    const initial = { text: "a", area: "b", on: false, pick: "2", many: ["1"], size: "s", n: 1 as number | null };
    const s = state(initial);
    const { find, all } = show(() => html`
      <input id="text" bind:value=${bind(s, "text")}>
      <textarea bind:value=${bind(s, "area")}></textarea>
      <input id="on" type="checkbox" bind:checked=${bind(s, "on")}>
      <select id="pick" bind:value=${bind(s, "pick")}>${each(["1", "2", "3"], (x) => x, (x) => html`<option value=${x}>${x}</option>`)}</select>
      <select id="many" multiple bind:value=${bind(s, "many")}><option>1</option><option>2</option></select>
      ${each(["s", "m"], (x) => x, (x) => html`<input type="radio" name="size" value=${x} bind:group=${bind(s, "size")}>`)}
      <input id="n" type="number" bind:value=${bind(s, "n")}>
    `);
    const [small, medium] = all("[type=radio]") as HTMLInputElement[];
    const values = () => [find<HTMLInputElement>("#text").value, find<HTMLTextAreaElement>("textarea").value, find<HTMLInputElement>("#on").checked, find<HTMLSelectElement>("#pick").value, [...find<HTMLSelectElement>("#many").selectedOptions].map((o) => o.value), [small!.checked, medium!.checked], find<HTMLInputElement>("#n").value];
    expect(values()).toEqual(["a", "b", false, "2", ["1"], [true, false], "1"]);

    await userEvent.fill(find("#text"), "typed");
    await userEvent.fill(find("textarea"), "more");
    await userEvent.click(find("#on"));
    await userEvent.selectOptions(find("#pick"), "3");
    await userEvent.selectOptions(find("#many"), ["1", "2"]);
    await userEvent.click(medium!);
    await userEvent.fill(find("#n"), "2.5");
    expect(s).toEqual({ text: "typed", area: "more", on: true, pick: "3", many: ["1", "2"], size: "m", n: 2.5 });
    await userEvent.clear(find("#n"));
    expect(s.n).toBeNull();

    Object.assign(s, structuredClone(initial));
    await settled();
    expect(values()).toEqual(["a", "b", false, "2", ["1"], [true, false], "1"]);
  });

  it("selects the bound option when options arrive later", async () => {
    const s = state({ pick: "b", options: [] as string[] });
    const { find } = show(() => html`<select bind:value=${bind(s, "pick")}>${each(s.options, (x) => x, (x) => html`<option>${x}</option>`)}</select>`);
    s.options = ["a", "b"];
    await settled();
    await vi.waitFor(() => expect(find<HTMLSelectElement>("select").value).toBe("b"));
  });

  it("dispatches store actions through explicit functions, and reverts rejected edits", async () => {
    const settings = store({
      state: { name: "A", on: false },
      actions: {
        rename(draft, name: string) {
          draft.name = name.toUpperCase().slice(0, 3);
        },
        ignore() {},
      },
    });
    const actions: unknown[] = [];
    observe(settings, ({ action, args }) => actions.push([action, ...args]));
    const { find, errors } = show(() => html`
      <input bind:value=${bind(() => settings.name, (name) => settings.rename(name))}>
      <input type="checkbox" bind:checked=${bind(() => settings.on, () => settings.ignore())}>
      <textarea bind:value=${bind(settings as any, "name")}></textarea>
    `);
    const input = find<HTMLInputElement>("input");
    await userEvent.click(input);
    await userEvent.keyboard("{End}bcd");
    expect(settings.name).toBe("ABC");
    expect(input.value).toBe("ABC");
    expect(actions).toEqual([["rename", "Ab"], ["rename", "ABc"], ["rename", "ABCd"]]);
    const box = find<HTMLInputElement>("[type=checkbox]");
    box.click();
    await settled();
    expect(box.checked).toBe(false);
    type(find("textarea"), "bypass");
    await settled();
    expect(errors[0]).toMatch(/could not change its value: Values of store "store" are read-only/);
    expect(find<HTMLTextAreaElement>("textarea").value).toBe("ABC");
  });

  it("keeps the caret when the application adjusts the text", async () => {
    const s = state({ text: "abcd" });
    const { find } = show(() => html`<input bind:value=${bind(() => s.text, (value) => void (s.text = value.toUpperCase()))}>`);
    const input = find<HTMLInputElement>("input");
    input.focus();
    input.setSelectionRange(2, 2);
    await userEvent.keyboard("x");
    expect([input.value, input.selectionStart]).toEqual(["ABXCD", 3]);
  });

  it("accepts a final input event that follows the end of composition", async () => {
    const s = state({ text: "a" });
    const { find } = show(() => html`<input bind:value=${bind(s, "text")}>`);
    const input = find<HTMLInputElement>("input");
    input.dispatchEvent(new CompositionEvent("compositionstart"));
    input.value = "か";
    input.dispatchEvent(new CompositionEvent("compositionend"));
    await settled();
    input.dispatchEvent(new InputEvent("input"));
    await settled();
    expect([s.text, input.value]).toEqual(["か", "か"]);
  });

  it("does not write during composition", async () => {
    const s = state({ text: "", other: 0 });
    const { find } = show(() => html`<p>${s.other}${s.text}</p><input bind:value=${bind(() => s.text, (value) => void (s.text = value.trim()))}>`);
    const input = find<HTMLInputElement>("input");
    const write = vi.fn();
    const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
    input.dispatchEvent(new CompositionEvent("compositionstart"));
    type(input, "に ");
    Object.defineProperty(input, "value", { configurable: true, get: () => native.get!.call(input), set: (v) => (write(v), native.set!.call(input, v)) });
    s.other++;
    await settled();
    expect(write).not.toHaveBeenCalled();
    expect(find("p").textContent).toBe("1に");
    input.dispatchEvent(new CompositionEvent("compositionend"));
    expect(write).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(write.mock.calls).toEqual([["に"]]));
  });
});

describe("keyed lists", () => {
  const list = () => {
    const s = state({ items: ["A", "B", "C"].map((id) => ({ id, label: id })) });
    const view = show(() => html`<ul>${each(s.items, (x) => x.id, (x, i) => html`<li>${i}${x.label}<input id=${x.id}></li>`)}</ul>`);
    const ids = () => view.all("input").map((x) => x.id).join("");
    return { s, ...view, ids };
  };

  it("reorders, inserts and removes while keeping identity, text and focus", async () => {
    const { s, find, ids, text } = list();
    const a = find<HTMLInputElement>("#A");
    await userEvent.type(a, "typed");
    a.setSelectionRange(1, 3);
    s.items = [s.items[2]!, s.items[0]!, s.items[1]!];
    await settled();
    expect(ids()).toBe("CAB");
    expect(text()).toBe("0C1A2B");
    expect(find("#A")).toBe(a);
    expect(document.activeElement).toBe(a);
    expect([a.value, a.selectionStart, a.selectionEnd]).toEqual(["typed", 1, 3]);
    s.items.reverse();
    await settled();
    expect([ids(), document.activeElement]).toEqual(["BAC", a]);
    s.items.splice(1, 0, { id: "N", label: "N" });
    s.items.shift();
    await settled();
    expect([ids(), document.activeElement]).toEqual(["NAC", a]);
  });

  it("keeps focus when the focused item itself moves", async () => {
    const { s, find, ids } = list();
    const c = find<HTMLInputElement>("#C");
    await userEvent.type(c, "x");
    s.items.unshift(s.items.pop()!);
    await settled();
    expect([ids(), document.activeElement, c.value]).toEqual(["CAB", c, "x"]);
  });

  it("updates one item without rendering the others", async () => {
    const s = state({ items: [{ id: 1, n: 0 }, { id: 2, n: 0 }] });
    const renders: number[] = [];
    const { text } = show(() => each(s.items, (x) => x.id, (x) => (renders.push(x.id), html`<p>${x.n}</p>`)));
    s.items[1]!.n = 5;
    await settled();
    expect(text()).toBe("05");
    expect(renders).toEqual([1, 2, 2]);
  });

  it("keeps local component state with its key", async () => {
    const Item = component<{ id: string }>((props) => {
      const own = state({ n: 0 });
      return () => html`<button @click=${() => own.n++}>${props.id}${own.n}</button>`;
    });
    const s = state({ ids: ["a", "b", "c"] });
    const { all, text } = show(() => html`${each(s.ids, (x) => x, (id) => Item({ id }))}`);
    all("button")[0]!.click();
    s.ids = ["c", "b", "a"];
    await settled();
    expect(text()).toBe("c0b0a1");
  });

  it("reports duplicate keys and keeps the previous list", async () => {
    const { s, ids, errors } = list();
    s.items.push({ id: "A", label: "again" });
    await settled();
    expect(errors).toEqual(['[axiom] List update failed: duplicate key "A". Each item needs its own key']);
    expect(ids()).toBe("ABC");
    s.items.pop();
    s.items.push({ id: "D", label: "D" });
    await settled();
    expect(ids()).toBe("ABCD");
  });

  it("matches a model under random edits", async () => {
    let seed = 11;
    const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    const s = state({ ids: [] as number[] });
    const { host, errors } = show(() => html`<p>${each(s.ids, (x) => x, (x) => (x % 3 ? html`<i>${x},</i>` : html`${x}${","}`))}</p>`);
    const nodes = new Map<string, Element>();
    for (let step = 0; step < 300; step++) {
      const pool = Array.from({ length: 12 }, (_, i) => i).sort(() => random(3) - 1);
      s.ids = pool.slice(0, random(13));
      await settled();
      expect(host.textContent).toBe(s.ids.map((x) => `${x},`).join(""));
      const present = new Map([...host.querySelectorAll("i")].map((el) => [el.textContent!, el]));
      for (const [key, el] of present) if (nodes.has(key)) expect(nodes.get(key)).toBe(el);
      nodes.clear();
      for (const [key, el] of present) nodes.set(key, el);
    }
    expect(errors).toEqual([]);
  });
});

describe("safety", () => {
  const hostile = [`<img src=x onerror="window.pwned=1">`, `"><script>window.pwned=1</script>`, `' onclick='window.pwned=1`, "</p><svg onload=window.pwned=1>"];

  it("keeps hostile text and attributes inert", async () => {
    const { host, find } = show(() => html`<p title=${hostile[2]} class="x ${hostile[1]}">${hostile[0]}${each(hostile, (x) => x, (x) => html`<b>${x}</b>`)}</p><input .value=${hostile[1]}>`);
    expect(host.querySelectorAll("img, script, svg")).toHaveLength(0);
    expect(find("p").getAttribute("title")).toBe(hostile[2]);
    await new Promise((done) => setTimeout(done, 20));
    expect((window as any).pwned).toBeUndefined();
  });

  it("does not trust data that imitates a template", () => {
    const fake = JSON.parse('{"strings":["<img src=x onerror=alert(1)>"],"values":[]}');
    const { host, errors } = show(() => html`<p>${fake}</p>`);
    expect(host.innerHTML).toBe("<p></p>");
    expect(errors[0]).toMatch(/this object cannot be rendered/);
  });

  it.each(["javascript:alert(1)", " JaVa\tScript:alert(1)", "\u0001javascript:alert(1)", "vbscript:x", "data:text/html,<script>1</script>"])("blocks the URL %j", async (url) => {
    const s = state({ url: "/ok" });
    const { find, errors } = show(() => html`<a href=${s.url}>x</a><a class="prop" .href=${s.url}>x</a><form action=${s.url}></form><iframe src=${s.url === "/ok" ? null : s.url}></iframe>`);
    s.url = url;
    await settled();
    expect(errors).toHaveLength(4);
    expect(errors[0]).toMatch(/URL was blocked/);
    expect([find("a").hasAttribute("href"), find(".prop").hasAttribute("href"), find("form").hasAttribute("action"), find("iframe").hasAttribute("src")]).toEqual([false, false, false, false]);
  });

  it.each(["values", "from", "to", "by"])("blocks script URLs in the animation attribute %s", async (name) => {
    const s = state({ url: "/ok" });
    const views: Record<string, () => View> = {
      values: () => html`<svg><a><animate attributeName="href" values=${s.url} dur="1s" repeatCount="indefinite"></animate></a></svg>`,
      from: () => html`<svg><a><animate attributeName="href" from=${s.url} to="/b" dur="1s"></animate></a></svg>`,
      to: () => html`<svg><a><set attributeName="href" to=${s.url}></set></a></svg>`,
      by: () => html`<svg><a><animate attributeName="href" by=${s.url} dur="1s"></animate></a></svg>`,
    };
    const { find, errors } = show(views[name]!);
    expect(find("animate, set").getAttribute(name)).toBe("/ok");
    s.url = "javascript:void(window.pwned=1)";
    await settled();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/URL was blocked/);
    expect(find("animate, set").hasAttribute(name)).toBe(false);
    find("a").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await new Promise((done) => setTimeout(done, 50));
    expect((window as any).pwned).toBeUndefined();
  });

  it("examines every entry of a list of animation values", () => {
    const { find, errors } = show(() => html`<svg><a><animate class="bad" attributeName="href" values=${"/a; java\tscript:alert(1)"}></animate><animate class="mixed" attributeName="href" Values="/a;${"javascript:alert(1)"}"></animate><animate class="good" attributeName="x" values=${"0;10;0"}></animate></a></svg>`);
    expect(errors).toHaveLength(2);
    expect([".bad", ".mixed", ".good"].map((name) => find(name).getAttribute("values"))).toEqual([null, null, "0;10;0"]);
  });

  it("allows ordinary URLs, and data URLs for images", () => {
    const urls = ["/a?b=javascript:1", "https://x.test", "mailto:a@b", "#x", "blob:x"];
    const { errors, all } = show(() => html`${each(urls, (u) => u, (u) => html`<a href=${u}>x</a>`)}<img src=${"data:image/gif;base64,R0lGODlhAQABAAAAACw="}>`);
    expect(errors).toEqual([]);
    expect(all("a").map((a) => a.getAttribute("href"))).toEqual(urls);
  });

  it("rejects unsafe or unsupported places with an explanation", () => {
    const attempts: [() => unknown, RegExp][] = [
      [() => html`<p onclick=${"x"}></p>`, /Use @click=/],
      [() => html`<p .innerHTML=${"x"}></p>`, /untrusted HTML/],
      [() => html`<iframe srcdoc=${"x"}></iframe>`, /untrusted HTML/],
      [() => html`<script>${"x"}</script>`, /<script> cannot contain a value/],
      [() => html`<script src=${"x"}></script>`, /<script> cannot contain values/],
      [() => html`<style>${"x"}</style>`, /<style> cannot contain a value/],
      [() => html`<textarea>${"x"}</textarea>`, /<textarea> cannot contain a value/],
      [() => html`<${"p"}>`, /element name cannot be a value/],
      [() => html`<p ${"hidden"}></p>`, /must follow an attribute name/],
      [() => html`<!-- ${"x"} -->`, /comment cannot contain a value/],
      [() => html`<p @click="a ${() => {}}"></p>`, /takes exactly one value/],
      [() => html`<input bind:valeu=${bind({ a: 1 }, "a")}>`, /Use bind:value, bind:checked or bind:group/],
      [() => html`<input bind:value=${"x"}>`, /needs a binding/],
      [() => html`<p @click=${"x"}></p>`, /an event needs a function/],
      [() => html`<p class=${{ a: true }}></p>`, /"class" needs text/],
      [() => html`${[1, 2]}`, /Use each\(/],
      [() => html`${() => 1}`, /a function cannot be rendered/],
    ];
    for (const [view, message] of attempts) {
      const { errors } = show(view);
      expect(errors, String(view)).toHaveLength(1);
      expect(errors[0]).toMatch(message);
    }
  });

  it("rejects values in SVG scripts and styles, however deep", () => {
    const code = "window.hacked = true";
    const attempts: [() => unknown, RegExp][] = [
      [() => html`<svg><script>${code}</script></svg>`, /<script> cannot contain a value/],
      [() => html`<svg><script>${html`${code}`}</script></svg>`, /<script> cannot contain a value/],
      [() => html`<svg><script><g>${code}</g></script></svg>`, /<script> cannot contain a value/],
      [() => html`<svg><style>${"* { color: red }"}</style></svg>`, /<style> cannot contain a value/],
    ];
    for (const [view, message] of attempts) {
      const { errors, host } = show(view);
      expect(errors, String(view)).toHaveLength(1);
      expect(errors[0]).toMatch(message);
      expect(host.querySelector("script, style")).toBeNull();
    }
    expect("hacked" in window).toBe(false);
  });

  it("parses quotes, comparison signs and unquoted attributes correctly", () => {
    const { host } = show(() => html`<a title="1 > 0 ${"x"}" id=${"i"} data-a='q"${1}' class = ${"c"}>a < b ${"y"}</a><!-- c --><br>`);
    expect(host.innerHTML).toBe(`<a title="1 > 0 x" id="i" data-a="q&quot;1" class="c">a &lt; b y</a><!-- c --><br>`.replace("1 > 0", host.innerHTML.includes("&gt; 0") ? "1 &gt; 0" : "1 > 0"));
  });
});
