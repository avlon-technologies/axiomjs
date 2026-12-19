/** The page behind scripts/bench.mjs: one table, implemented by hand and with AxiomJS. */
import { bind, component, computed, each, effect, html, mount, settled, state, store } from "axiomjs";

type Row = { id: number; label: string };
interface Table {
  set(rows: Row[]): void;
  append(rows: Row[]): void;
  updateEveryTenth(): void;
  select(index: number): void;
  swap(a: number, b: number): void;
  remove(index: number): void;
  dispose(): void;
}

let nextId = 1;
const words = ["quick", "bright", "calm", "eager", "fancy", "table", "chair", "house", "mouse", "keyboard"];
const create = (count: number): Row[] => Array.from({ length: count }, () => ({ id: nextId, label: `${words[nextId % 5]} ${words[5 + (nextId++ % 5)]}` }));

/** What a careful developer writes by hand: cloned rows and one handler per action. */
function manual(host: HTMLElement): Table {
  const table = document.createElement("table");
  const body = table.appendChild(document.createElement("tbody"));
  host.append(table);
  const template = document.createElement("template");
  template.innerHTML = "<tr><td></td><td><a></a></td><td><button>x</button></td></tr>";
  type Entry = { row: Row; element: HTMLElement; text: Text };
  let entries: Entry[] = [];
  let selected: Entry | undefined;

  const select = (entry: Entry | undefined) => {
    if (selected) selected.element.className = "";
    selected = entry;
    if (entry) entry.element.className = "selected";
  };
  const remove = (entry: Entry) => {
    entries.splice(entries.indexOf(entry), 1);
    entry.element.remove();
  };
  const add = (rows: Row[]) => {
    const fragment = document.createDocumentFragment();
    for (const row of rows) {
      const element = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
      const id = element.firstChild!;
      const link = id.nextSibling!.firstChild!;
      const button = id.nextSibling!.nextSibling!.firstChild!;
      id.textContent = String(row.id);
      const text = new Text(row.label);
      link.appendChild(text);
      const entry = { row, element, text };
      link.addEventListener("click", () => select(entry));
      button.addEventListener("click", () => remove(entry));
      entries.push(entry);
      fragment.append(element);
    }
    body.append(fragment);
  };
  return {
    set(rows) {
      body.textContent = "";
      entries = [];
      selected = undefined;
      add(rows);
    },
    append: add,
    updateEveryTenth() {
      for (let i = 0; i < entries.length; i += 10) {
        const { row, text } = entries[i]!;
        row.label += " !";
        text.data = row.label;
      }
    },
    select: (index) => select(entries[index]),
    swap(a, b) {
      const first = entries[a]!;
      const second = entries[b]!;
      const after = second.element.nextSibling;
      body.insertBefore(second.element, first.element);
      body.insertBefore(first.element, after);
      entries[a] = second;
      entries[b] = first;
    },
    remove: (index) => remove(entries[index]!),
    dispose: () => table.remove(),
  };
}

function axiom(host: HTMLElement): Table {
  const data = state({ rows: [] as Row[], selected: 0 });
  const App = component(() => () => html`
    <table><tbody>${each(data.rows, (row) => row.id, (row) => html`
      <tr class=${row.id === data.selected ? "selected" : ""}><td>${row.id}</td><td><a @click=${() => (data.selected = row.id)}>${row.label}</a></td><td><button @click=${() => data.rows.splice(data.rows.indexOf(row), 1)}>x</button></td></tr>
    `)}</tbody></table>
  `);
  const dispose = mount(App, host);
  return {
    set: (rows) => (data.rows = rows),
    append: (rows) => data.rows.push(...rows),
    updateEveryTenth() {
      for (let i = 0; i < data.rows.length; i += 10) data.rows[i]!.label += " !";
    },
    select: (index) => (data.selected = data.rows[index]!.id),
    swap(a, b) {
      const first = data.rows[a]!;
      data.rows[a] = data.rows[b]!;
      data.rows[b] = first;
    },
    remove: (index) => data.rows.splice(index, 1),
    dispose,
  };
}

const kinds = { manual, axiom };
const host = document.querySelector<HTMLElement>("#host")!;
let mounted: Table | undefined;

/** Times the change, the framework's update and the resulting layout. */
async function time(change: () => void): Promise<number> {
  (globalThis as { gc?: () => void }).gc?.();
  const start = performance.now();
  change();
  await settled();
  void host.offsetHeight;
  return performance.now() - start;
}

const steps: Record<string, (table: Table) => void> = {
  "create 1,000": (table) => table.set(create(1000)),
  "replace 1,000": (table) => table.set(create(1000)),
  "update every 10th": (table) => table.updateEveryTenth(),
  "select": (table) => table.select(5),
  "swap 2 rows": (table) => table.swap(1, 998),
  "remove 1 row": (table) => table.remove(500),
  "append 1,000": (table) => table.append(create(1000)),
  "clear": (table) => table.set([]),
};

const global = store({
  state: { count: 0 },
  actions: {
    up(draft) {
      draft.count++;
    },
  },
});
const Row = component((props: { id: number }) => {
  const own = state({ text: "", open: false });
  const label = computed(() => `${props.id}:${global.count}:${own.text}`);
  effect(() => {
    void label.value;
    return () => {};
  });
  return () => html`<p>${label.value}<input bind:value=${bind(own, "text")}><button @click=${() => (own.open = !own.open)}>x</button></p>`;
});

const bench = {
  operations: Object.keys(steps),
  async run(kind: keyof typeof kinds) {
    const table = kinds[kind](host);
    const result: Record<string, number> = {};
    for (const [name, step] of Object.entries(steps)) result[name] = await time(() => step(table));
    table.dispose();
    return result;
  },
  mount(kind: keyof typeof kinds) {
    mounted = kinds[kind](host);
  },
  async fill(count: number) {
    mounted!.set(create(count));
    await settled();
  },
  async cycle(count: number) {
    const ids = Array.from({ length: 1000 }, (_, i) => i);
    for (let i = 0; i < count; i++) {
      const dispose = mount(component(() => () => html`${each(ids, (id) => id, (id) => Row({ id }))}`), host);
      global.up();
      await settled();
      dispose();
    }
  },
};
declare global {
  interface Window {
    bench: typeof bench;
  }
}
window.bench = bench;
