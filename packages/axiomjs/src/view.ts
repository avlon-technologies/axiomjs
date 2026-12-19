import { Reaction, dev, evaluate, fields, flush, raw, readItems, report, scoped, type Owner } from "./reactive.js";

/** Content that occupies one place in the page. It always has at least one node. */
export interface Block {
  readonly first: Node;
  readonly last: Node;
  /** Updates in place and returns true when `view` is the same logical content. */
  accept(view: View): boolean;
  dispose(): void;
}
export type Content = Node | Block;

/** Something that can be placed in a template: the result of `html`, `each()` or a component call. */
export abstract class View {
  /** Makes the type nominal, so that other values are rejected where a view is expected. */
  protected declare readonly nominal: true;
  /** @internal */
  abstract create(owner: Owner): Block;
}

export type Renderable = View | Node | string | number | bigint | boolean | null | undefined;

const isNode = (content: Content): content is Node => content instanceof Node;
export const firstOf = (content: Content): Node => (isNode(content) ? content : content.first);
export const lastOf = (content: Content): Node => (isNode(content) ? content : content.last);

/** Inserts new content, which is either a detached node or all children of its own fragment. */
function insert(parent: Node, content: Content, before: Node | null): void {
  const first = firstOf(content);
  const fragment = first.parentNode;
  parent.insertBefore(fragment?.nodeType === 11 && !(fragment as ShadowRoot).host ? fragment : first, before);
}

function eachNode(content: Content, visit: (node: Node) => void): void {
  const last = lastOf(content);
  for (let node: Node | null = firstOf(content); node; ) {
    const next: Node | null = node === last ? null : node.nextSibling;
    visit(node);
    node = next;
  }
}

export function dispose(content: Content): void {
  if (!isNode(content)) content.dispose();
}

function remove(content: Content): void {
  dispose(content);
  eachNode(content, (node) => node.parentNode?.removeChild(node));
}

function create(value: unknown, owner: Owner): Content {
  if (value instanceof View) return value.create(owner);
  if (value instanceof Node && value.nodeType !== 11) return value;
  return new Text(textOf(value));
}

function textOf(value: unknown): string {
  if (value === null || value === undefined || typeof value === "boolean") return "";
  if (Array.isArray(value)) throw new TypeError("an array cannot be rendered directly. Use each(items, item => item.id, item => html`…`)");
  if (typeof value === "function") throw new TypeError("a function cannot be rendered. Call it, for example Counter({ … })");
  if (typeof value === "object" || typeof value === "symbol") throw new TypeError(`this ${typeof value} cannot be rendered. Use text, html, each() or a component`);
  return String(value);
}

/** Makes `old` show `value`, keeping its DOM when it is the same logical content. */
export function patch(old: Content, value: unknown, owner: Owner): Content {
  if (value === old) return old;
  if (value instanceof View) {
    if (!isNode(old) && old.accept(value)) return old;
  } else if (old instanceof Text && !(value instanceof Node)) {
    const text = textOf(value);
    if (old.data !== text) old.data = text;
    return old;
  }
  const next = create(value, owner);
  const at = firstOf(old);
  insert(at.parentNode!, next, at);
  remove(old);
  return next;
}

/** A reaction that owns rendered content. */
abstract class Region extends Reaction implements Block {
  content: Content | undefined = undefined;
  abstract view(): unknown;
  abstract accept(view: View): boolean;

  execute(): void {
    try {
      const value = evaluate(this, () => this.view());
      dev.on?.("render", this);
      this.content = this.content ? patch(this.content, value, this) : create(value, this);
    } catch (error) {
      report(error, this, `${this.label} failed to render`);
      this.content ??= new Text();
    }
  }

  get first(): Node {
    return firstOf(this.content!);
  }

  get last(): Node {
    return lastOf(this.content!);
  }

  override dispose(): void {
    if (this.disposed) return;
    super.dispose();
    dispose(this.content!);
  }
}

// --- Components -----------------------------------------------------------

export type Setup<P> = (props: Readonly<P>) => () => Renderable;
export type Component<P = {}> = (...args: {} extends P ? [props?: P] : [props: P]) => View;

export class ComponentView extends View {
  constructor(
    readonly setup: Setup<any>,
    readonly props: object,
    /** Distinguishes uses of one component that must not share an instance. */
    readonly key?: unknown,
  ) {
    super();
  }
  create(owner: Owner): Block {
    return new ComponentRegion(this, owner);
  }
}

export class ComponentRegion extends Region {
  readonly props: object;
  readonly label: string;
  readonly #setup: Setup<any>;
  readonly #key: unknown;
  readonly #setProps: (props: object) => void;
  #render: () => unknown = () => null;

  constructor(view: ComponentView, owner: Owner) {
    super(owner);
    const { setup, key, props } = view;
    this.#setup = setup;
    this.#key = key;
    this.label = setup.name ? `Component ${setup.name}` : "Component";
    [this.props, this.#setProps] = fields({ ...props }, "Component inputs");
    dev.on?.("setup", this);
    try {
      const render = scoped(this, () => evaluate(undefined, () => setup(this.props), false));
      if (typeof render !== "function") throw new TypeError("setup must return a render function, such as () => html`…`");
      this.#render = render;
    } catch (error) {
      report(error, this, `${this.label} setup failed`);
    }
    this.execute();
  }

  view(): unknown {
    return this.#render();
  }

  accept(view: View): boolean {
    if (!(view instanceof ComponentView) || view.setup !== this.#setup || view.key !== this.#key) return false;
    const next: Record<string, unknown> = { ...view.props };
    for (const key of Object.keys(this.props)) if (!(key in next)) next[key] = undefined;
    this.#setProps(next);
    return true;
  }

  override dispose(): void {
    if (!this.disposed) dev.on?.("dispose", this);
    super.dispose();
  }
}

/**
 * Defines a component. `setup` runs once per mounted instance. The function it
 * returns renders, and runs again when reactive values it read change.
 */
export function component<P extends object = {}>(setup: Setup<P>): Component<P> {
  return (...args) => new ComponentView(setup, args[0] ?? {});
}

// --- Conditions and lists -------------------------------------------------

/** Renders `then(value)` while `value` is truthy, otherwise the optional alternative. */
export function when<T>(
  value: T,
  then: (value: Exclude<T, null | undefined | false | 0 | "">) => Renderable,
  otherwise?: () => Renderable,
): Renderable {
  return value ? then(value as never) : otherwise?.();
}

class ListView extends View {
  constructor(
    readonly items: readonly any[],
    readonly key: (item: any) => unknown,
    readonly render: (item: any, index: number) => Renderable,
  ) {
    super();
  }
  create(owner: Owner): Block {
    return new List(this, owner);
  }
}

/** Renders one entry per item. The key identifies an item: its DOM and state follow it when the list changes. */
export function each<T>(
  items: readonly T[],
  key: (item: T) => string | number,
  render: (item: T, index: number) => Renderable,
): View {
  return new ListView(items, key, render);
}

class Row extends Region {
  constructor(readonly list: List, readonly key: unknown, public item: unknown, public index: number) {
    super(list);
    this.execute();
  }
  get label(): string {
    return "List entry";
  }
  view(): unknown {
    return this.list.source!.render(this.item, this.index);
  }
  accept(): boolean {
    return false;
  }
}

class List extends Reaction implements Block {
  source: ListView | undefined = undefined;
  rows: Row[] = [];
  readonly last = new Text();

  constructor(view: ListView, owner: Owner) {
    super(owner);
    document.createDocumentFragment().append(this.last);
    this.accept(view);
  }

  get label(): string {
    return "List";
  }

  get first(): Node {
    return this.rows[0]?.first ?? this.last;
  }

  accept(view: View): boolean {
    if (!(view instanceof ListView)) return false;
    this.source = view;
    this.reconcile(true);
    return true;
  }

  execute(): void {
    this.reconcile(false);
  }

  override dispose(): void {
    super.dispose();
    for (const row of this.rows) row.dispose();
  }

  /** `refresh` re-renders every entry, because a new render function may have captured new values. */
  reconcile(refresh: boolean): void {
    const { key: keyOf, render, items: list } = this.source!;
    let items: readonly unknown[];
    let keys: unknown[];
    try {
      items = evaluate(this, () => readItems(list));
      keys = evaluate(undefined, () => items.map((item) => keyOf(raw(item))));
      const unique = new Set(keys);
      if (unique.size < keys.length) {
        throw new Error(`duplicate key "${String(keys.find((key) => !unique.delete(key)))}". Each item needs its own key`);
      }
    } catch (error) {
      report(error, this, "List update failed");
      return;
    }

    const old = this.rows;
    const rows: Row[] = new Array(keys.length);
    let start = 0;
    let end = keys.length;
    let oldEnd = old.length;
    while (start < end && start < oldEnd && old[start]!.key === keys[start]) start++;
    while (start < end && start < oldEnd && old[oldEnd - 1]!.key === keys[end - 1]) oldEnd--, end--;

    // Previous position (plus one) of each entry in the changed middle; 0 means new.
    const from = new Int32Array(end - start);
    let moved = false;
    if (start < oldEnd) {
      const positions = new Map<unknown, number>();
      for (let i = start; i < end; i++) positions.set(keys[i], i);
      let furthest = -1;
      for (let i = start; i < oldEnd; i++) {
        const row = old[i]!;
        const to = positions.get(row.key);
        if (to === undefined) {
          remove(row);
          continue;
        }
        rows[to] = row;
        from[to - start] = i + 1;
        if (to < furthest) moved = true;
        else furthest = to;
      }
    }

    for (let i = 0; i < keys.length; i++) {
      const item = items[i];
      const row = i < start ? old[i]! : i >= end ? old[i - end + oldEnd]! : rows[i];
      if (!row) {
        rows[i] = new Row(this, keys[i], item, i);
        continue;
      }
      const changed = refresh || !Object.is(row.item, item) || (render.length > 1 && row.index !== i);
      rows[i] = row;
      row.item = item;
      row.index = i;
      if (changed) row.execute();
    }
    this.rows = rows;
    if (start === end) return;

    const parent = this.last.parentNode!;
    const still = moved ? longestRun(from) : undefined;
    const focused = moved ? (document.activeElement as HTMLElement | null) : null;
    let before = rows[end]?.first ?? this.last;
    for (let i = end; i-- > start; ) {
      const row = rows[i]!;
      if (!from[i - start]) insert(parent, row, before);
      else if (still && !still.has(i - start)) eachNode(row, (node) => move(parent, node, before));
      before = row.first;
    }
    // Where the platform cannot move a node in place, moving it drops focus.
    if (focused && focused !== document.activeElement && focused.isConnected) focused.focus({ preventScroll: true });
  }
}

function move(parent: Node & { moveBefore?: (node: Node, before: Node) => void }, node: Node, before: Node): void {
  if (parent.moveBefore && parent.isConnected) parent.moveBefore(node, before);
  else parent.insertBefore(node, before);
}

/** Indexes of a longest increasing run: the entries that can stay where they are. */
function longestRun(from: Int32Array): Set<number> {
  const tails: number[] = [];
  const previous = new Int32Array(from.length);
  from.forEach((position, i) => {
    if (!position) return;
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (from[tails[middle]!]! < position) low = middle + 1;
      else high = middle;
    }
    previous[i] = low ? tails[low - 1]! : -1;
    tails[low] = i;
  });
  const run = new Set<number>();
  for (let i = tails.at(-1) ?? -1; i >= 0; i = previous[i]!) run.add(i);
  return run;
}

// --- Mounting -------------------------------------------------------------

export interface MountOptions {
  /** Receives every error from this application's setup, rendering, events, effects and cleanup. */
  onError?: (error: Error) => void;
}

const hosts = new WeakMap<object, Content>();

/** What is mounted in `host`, for diagnostics. */
export const contentOf = (host: object): unknown => hosts.get(host);

/** Renders into `host`, after any existing content, and returns a function that removes it again. */
export function mount(app: Component | View, host: Element | ShadowRoot | null, options: MountOptions = {}): () => void {
  if (!(host instanceof Element || host instanceof ShadowRoot)) {
    throw new TypeError(`mount() needs an element to render into, but received ${String(host)}. Check the selector and that the element exists.`);
  }
  if (hosts.has(host)) throw new Error("mount(): this element already hosts an application. Dispose the first one before mounting again.");
  const view = typeof app === "function" ? app() : app;
  if (!(view instanceof View)) throw new TypeError("mount() needs a component, such as mount(App, host).");
  const content = create(view, { owner: undefined, onError: options.onError });
  hosts.set(host, content);
  insert(host, content, null);
  flush();
  return () => {
    if (hosts.get(host) !== content) return;
    hosts.delete(host);
    remove(content);
  };
}
