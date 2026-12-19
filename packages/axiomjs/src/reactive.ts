/**
 * The single reactive foundation: sources (cells and computeds) linked to the
 * targets (computeds and reactions) that read them.
 *
 * A write marks direct readers DIRTY and everything behind a computed CHECK.
 * Computeds settle on read, so derived values are never out of date. Reactions
 * settle together in one microtask, so the DOM never shows a half-applied change.
 */
const CLEAN = 0;
const CHECK = 1;
const DIRTY = 2;
const DISPOSED = 3;

interface Source {
  subs: Link | undefined;
  /** The last run that recorded this source, so repeated reads cost nothing. */
  mark: number;
}

class Link {
  nextDep: Link | undefined;
  prevSub: Link | undefined = undefined;
  nextSub: Link | undefined;
  constructor(readonly source: Source, readonly target: Target, nextDep: Link | undefined) {
    this.nextDep = nextDep;
    this.nextSub = source.subs;
  }
}

abstract class Target {
  deps: Link | undefined = undefined;
  cursor: Link | undefined = undefined;
  run = 0;
  status = DIRTY;
  /** Called once when the target first leaves CLEAN. */
  abstract stale(): void;
}

let active: Target | undefined;
/** True while rendering or computing, when writes would make results depend on order. */
let locked = false;
let owner: Reaction | undefined;
let runs = 0;
let epoch = 0;
let ids = 0;

export type DevEvent = "setup" | "render" | "state" | "change" | "dispose";

/** Diagnostics attach here. Nothing is recorded unless `axiomjs/devtools` sets it. */
export const dev: { on?: ((event: DevEvent, subject: unknown, detail?: unknown) => void) | undefined } = {};

function track(source: Source): void {
  const target = active;
  if (!target || source.mark === target.run) return;
  source.mark = target.run;
  const { cursor } = target;
  const next = cursor ? cursor.nextDep : target.deps;
  if (next && next.source === source) {
    target.cursor = next;
    return;
  }
  const link = new Link(source, target, next);
  if (cursor) cursor.nextDep = link;
  else target.deps = link;
  target.cursor = link;
  if (source.subs) source.subs.prevSub = link;
  source.subs = link;
}

/** Drops the dependencies that the latest run did not read. */
function trim(target: Target): void {
  const keep = target.status === DISPOSED ? undefined : target.cursor;
  let link = keep ? keep.nextDep : target.deps;
  if (keep) keep.nextDep = undefined;
  else target.deps = undefined;
  target.cursor = undefined;
  for (; link; link = link.nextDep) {
    const { source, prevSub, nextSub } = link;
    if (nextSub) nextSub.prevSub = prevSub;
    if (prevSub) prevSub.nextSub = nextSub;
    else {
      source.subs = nextSub;
      if (!nextSub && source instanceof Computed) source.sleep();
    }
  }
}

function mark(source: Source, status: number): void {
  for (let link = source.subs; link; link = link.nextSub) {
    const { target } = link;
    const previous = target.status;
    if (previous < status) {
      target.status = status;
      if (previous === CLEAN) target.stale();
    }
  }
}

function isStale(target: Target): boolean {
  for (let link = target.deps; link && target.status === CHECK; link = link.nextDep) {
    if (link.source instanceof Computed) link.source.refresh();
  }
  if (target.status === CHECK) target.status = CLEAN;
  return target.status === DIRTY;
}

/** Runs `fn`, recording its reads on `target` (or on nothing when undefined). */
export function evaluate<T>(target: Target | undefined, fn: () => T, lock = true): T {
  const previousActive = active;
  const previousLock = locked;
  active = target;
  locked = lock;
  if (target) {
    target.cursor = undefined;
    target.run = ++runs;
    target.status = CLEAN;
  }
  try {
    return fn();
  } finally {
    active = previousActive;
    locked = previousLock;
    if (target) trim(target);
  }
}

export function assertWritable(): void {
  if (locked) {
    throw new Error("State cannot change while rendering, computing or inside a store action. Move the change into an event handler or effect().");
  }
}

export function assertSetup(what: string): void {
  if (locked) {
    throw new Error(`${what} cannot be created while rendering or computing. Create it once in component setup, before the returned render function.`);
  }
}

// --- Derived values -------------------------------------------------------

export interface ReadonlyValue<T> {
  readonly value: T;
}

class Computed<T> extends Target implements Source, ReadonlyValue<T> {
  subs: Link | undefined = undefined;
  mark = 0;
  #result: unknown;
  #failed = false;
  #busy = false;
  #epoch = -1;
  readonly #fn: () => T;

  constructor(fn: () => T) {
    super();
    this.#fn = fn;
  }

  get value(): T {
    if (this.#busy) throw new Error("A computed value depends on itself. Break the cycle between these computed() functions.");
    track(this);
    if (this.subs) this.refresh();
    // Without readers nothing is subscribed, so a longer-lived source never retains this value.
    else if (this.#epoch !== epoch) this.#compute();
    if (this.#failed) throw this.#result;
    return this.#result as T;
  }

  refresh(): void {
    if (isStale(this)) this.#compute();
  }

  /** The last reader left: unsubscribe, and start over for the next one. */
  sleep(): void {
    this.cursor = undefined;
    trim(this);
    this.status = DIRTY;
  }

  stale(): void {
    mark(this, CHECK);
  }

  #compute(): void {
    const before = this.#result;
    const failedBefore = this.#failed;
    this.#busy = true;
    try {
      this.#result = evaluate(this.subs && this, this.#fn);
      this.#failed = false;
    } catch (error) {
      this.#result = error;
      this.#failed = true;
    }
    this.#busy = false;
    this.#epoch = epoch;
    if (failedBefore !== this.#failed || !Object.is(before, this.#result)) {
      for (let link = this.subs; link; link = link.nextSub) {
        if (link.target.status === CHECK) link.target.status = DIRTY;
      }
    }
  }
}

/** Derives a read-only value. It is cached, and recalculated only when something it read changes. */
export function computed<T>(fn: () => T): ReadonlyValue<T> {
  assertSetup("computed()");
  return new Computed(fn);
}

// --- Reactions and scheduling ---------------------------------------------

export interface Owner {
  readonly owner: Owner | undefined;
  readonly onError?: ((error: Error) => void) | undefined;
}

/** Work that runs again, in creation order, when something it read changes. */
export abstract class Reaction extends Target implements Owner {
  readonly id = ++ids;
  readonly owner: Owner | undefined;
  /** How often it ran in the current flush and caused more work; see `flush`. */
  turn = inherited;
  cleanups: (() => void)[] | undefined = undefined;

  constructor(by: Owner | undefined) {
    super();
    this.owner = by;
  }

  abstract readonly label: string;
  abstract execute(): void;

  stale(): void {
    enqueue(this, queue);
  }

  update(): void {
    if (isStale(this)) this.execute();
  }

  clean(): void {
    const { cleanups } = this;
    this.cleanups = undefined;
    for (let i = cleanups ? cleanups.length : 0; i--; ) {
      try {
        evaluate(undefined, cleanups![i]!, false);
      } catch (error) {
        report(error, this, "Cleanup failed");
      }
    }
  }

  /** Accepts the latest changes without running. */
  settle(): void {
    if (!this.disposed) this.status = CLEAN;
  }

  get disposed(): boolean {
    return this.status === DISPOSED;
  }

  dispose(): void {
    if (this.disposed) return;
    this.status = DISPOSED;
    trim(this);
    this.clean();
  }
}

/** A reaction for side effects. It runs after the DOM has been updated. */
export class Effect extends Reaction {
  constructor(readonly fn: () => unknown, by: Owner | undefined) {
    super(by);
  }

  get label(): string {
    return "Effect";
  }

  override stale(): void {
    enqueue(this, effects);
  }

  execute(): void {
    this.clean();
    try {
      const cleanup = scoped(this, () => evaluate(this, this.fn, false));
      if (typeof cleanup === "function") (this.cleanups ??= []).push(cleanup as () => void);
    } catch (error) {
      report(error, this, "Effect failed");
    }
    if (this.disposed) this.clean();
  }
}

let queue: Reaction[] = [];
let effects: Reaction[] = [];
let pending: Promise<void> | undefined;
let flushing = false;

function enqueue(reaction: Reaction, into: Reaction[]): void {
  into.push(reaction);
  enqueued++;
  pending ??= Promise.resolve().then(flush);
}

/** Schedules another run even though nothing the reaction read has changed. */
export function rerun(reaction: Reaction): void {
  if (reaction.disposed) return;
  const idle = reaction.status === CLEAN;
  reaction.status = DIRTY;
  if (idle) reaction.stale();
}

const MAX_RUNS = 100;
/** `turn` counts from here in this flush. A new flush moves it on, which resets every count. */
let floor = 0;
/** The count that a reaction created now starts with, so that replacing a reaction does not reset the count. */
let inherited = 0;
let enqueued = 0;

export function flush(): void {
  if (flushing) return;
  flushing = true;
  floor += 1000;
  const limit = floor + MAX_RUNS;
  while (queue.length || effects.length) {
    let batch = queue;
    if (batch.length) queue = [];
    else {
      batch = effects;
      effects = [];
    }
    // Parents are created before children, so they update (or remove) them first.
    batch.sort((a, b) => a.id - b.id);
    for (const reaction of batch) {
      if (reaction.disposed) continue;
      const turn = Math.max(reaction.turn, floor);
      inherited = turn + 1;
      if (turn >= limit) {
        // Reported once. Whatever the report causes must not start the reaction again.
        reaction.turn = inherited;
        reaction.status = CLEAN;
        if (turn === limit) report(new Error("it keeps causing updates of what it reads"), reaction, `${reaction.label} stopped after ${MAX_RUNS} runs in one update`);
        continue;
      }
      const before = enqueued;
      // Every application shares this loop, so nothing may escape from one of them.
      try {
        reaction.update();
      } catch (error) {
        report(error, reaction, "Update failed");
      }
      // Only a run that causes more work can keep the loop going. Others may follow it to the end.
      if (enqueued > before) reaction.turn = inherited;
    }
  }
  inherited = 0;
  flushing = false;
  pending = undefined;
}

/** Resolves once every change made so far has reached the DOM and effects have run. */
export async function settled(): Promise<void> {
  while (pending) await pending;
}

/** Runs `fn` with `reaction` collecting the cleanup of whatever it creates. */
export function scoped<T>(reaction: Reaction, fn: () => T): T {
  const previous = owner;
  owner = reaction;
  try {
    return fn();
  } finally {
    owner = previous;
  }
}

export const currentOwner = (): Reaction | undefined => owner;

/** Registers cleanup if there is an owner; module-level callers manage their own lifetime. */
export function whenDisposed(fn: () => void): void {
  if (owner) (owner.cleanups ??= []).push(fn);
}

/** Runs `fn` once when the current component is removed, or before the current effect runs again. */
export function onCleanup(fn: () => void): void {
  if (!owner) throw new Error("onCleanup() must be called during component setup or inside effect().");
  whenDisposed(fn);
}

/**
 * Runs a side effect now and whenever something it read changes. Return a
 * function to clean up first. In a component, the first run follows mounting
 * and the effect stops on removal. Returns a function that stops it early.
 */
export function effect(fn: () => void | (() => void)): () => void {
  assertSetup("effect()");
  const reaction = new Effect(fn, owner);
  const stop = () => reaction.dispose();
  whenDisposed(stop);
  if (owner) enqueue(reaction, effects);
  else reaction.execute();
  return stop;
}

/** The message of anything thrown, even of a value that has no text. */
export function messageOf(cause: unknown): string {
  try {
    return String(cause instanceof Error ? cause.message : cause);
  } catch {
    return "a value that cannot be shown as text";
  }
}

/** Sends an error to the nearest `onError`, or to the platform's global error reporting. */
export function report(cause: unknown, by: Owner | undefined, doing: string): void {
  const error = new Error(`[axiom] ${doing}: ${messageOf(cause)}`, { cause });
  let at = by;
  while (at && !at.onError) at = at.owner;
  // A handler that throws must not interrupt the update, which other applications share.
  try {
    if (at) at.onError!(error);
    else if (globalThis.reportError) globalThis.reportError(error);
    else console.error(error);
  } catch (failure) {
    if (at) report(failure, undefined, "Error handler failed");
    else console.error(error, failure);
  }
}

// --- Reactive objects -----------------------------------------------------

class Cell implements Source {
  subs: Link | undefined = undefined;
  mark = 0;
  constructor(readonly key: PropertyKey, readonly next: Cell | undefined) {}
}

const RAW = Symbol("raw");
/** Stands for "the set of keys" of an object, and for the whole content of an array. */
const KEYS = Symbol("keys");
const MUTATORS = /^(push|pop|shift|unshift|splice|sort|reverse|fill|copyWithin)$/;
const proxies = new WeakMap<object, object>();

export const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;

export function isPlain(value: object): boolean {
  if (Array.isArray(value)) return true;
  const proto = Object.getPrototypeOf(value);
  // The second test accepts plain objects from other realms, such as iframes.
  return !proto || !Object.getPrototypeOf(proto);
}

/** The plain object behind a reactive one; any other value is returned unchanged. */
export function raw<T>(value: T): T {
  return (isObject(value) && (value as Record<symbol, T>)[RAW]) || value;
}

function supported<T>(value: T): T {
  if (value instanceof Map || value instanceof Set || value instanceof WeakMap || value instanceof WeakSet) {
    throw new Error(`${value.constructor.name} is not reactive. Use a plain object or an array in state.`);
  }
  return value;
}

/** Gives plain objects and arrays a reactive proxy. Frozen data and class instances pass through. */
function wrap<T>(value: T): T {
  if (!isObject(value)) return value;
  const known = proxies.get(value);
  if (known) return known as T;
  if (!isPlain(supported(value)) || Object.isFrozen(value)) return value;
  const proxy = new Proxy<object>(value, new Handler());
  proxies.set(value, proxy);
  return proxy as T;
}

class Handler implements ProxyHandler<object> {
  cells: Cell | undefined = undefined;
  index: Map<PropertyKey, Cell> | undefined = undefined;

  /** With a label, the object is shallow, and read-only to everyone but its creator. */
  constructor(readonly label?: string) {}

  find(key: PropertyKey, create: boolean): Cell | undefined {
    const { index } = this;
    let count = 0;
    if (index) {
      const known = index.get(key);
      if (known) return known;
    } else {
      for (let cell = this.cells; cell; cell = cell.next, count++) if (cell.key === key) return cell;
    }
    if (!create) return;
    const cell = (this.cells = new Cell(key, this.cells));
    if (index) index.set(key, cell);
    // Objects used as dictionaries outgrow a linear search.
    else if (count > 8) {
      this.index = new Map();
      for (let each: Cell | undefined = cell; each; each = each.next) this.index.set(each.key, each);
    }
    return cell;
  }

  read(target: object, key: PropertyKey): void {
    if (active) track(this.find(Array.isArray(target) ? KEYS : key, true)!);
  }

  fire(key: PropertyKey): void {
    epoch++;
    const cell = this.find(key, false);
    if (cell) mark(cell, DIRTY);
    dev.on?.("change", this.label, key === KEYS ? "(items)" : String(key));
  }

  guard(): void {
    if (this.label) throw new TypeError(`${this.label} are read-only.`);
    assertWritable();
  }

  write(target: any, key: PropertyKey, value: unknown): void {
    const list = Array.isArray(target);
    const existed = Object.hasOwn(target, key);
    if (existed) {
      if (Object.is(target[key], value)) return;
      target[key] = value;
    }
    // Defining (not assigning) keeps a "__proto__" key from untrusted data inert.
    else Object.defineProperty(target, key, { value, writable: true, enumerable: true, configurable: true });
    if (!list) this.fire(key);
    if (list || !existed) this.fire(KEYS);
  }

  get(target: any, key: PropertyKey): unknown {
    if (key === RAW) return this.label ? undefined : target;
    const value = target[key];
    if (key in target && !Object.hasOwn(target, key)) {
      if (Array.isArray(target) && typeof key === "string" && MUTATORS.test(key)) {
        return (...args: unknown[]) => {
          this.guard();
          const result = value.apply(target, args.map((arg) => supported(raw(arg))));
          this.fire(KEYS);
          return wrap(result);
        };
      }
      return value;
    }
    this.read(target, key);
    return this.label ? value : wrap(value);
  }

  set(target: object, key: PropertyKey, next: unknown): boolean {
    this.guard();
    this.write(target, key, supported(raw(next)));
    return true;
  }

  deleteProperty(target: any, key: PropertyKey): boolean {
    this.guard();
    if (Object.hasOwn(target, key)) {
      delete target[key];
      this.fire(key);
      this.fire(KEYS);
    }
    return true;
  }

  defineProperty(): boolean {
    throw new TypeError("Reactive objects do not support defineProperty. Assign the property instead.");
  }

  has(target: object, key: PropertyKey): boolean {
    this.read(target, key);
    return key in target;
  }

  ownKeys(target: object): (string | symbol)[] {
    this.read(target, KEYS);
    return Reflect.ownKeys(target);
  }
}

/** Deeply copies plain objects and arrays; other values are kept by reference. */
export function clone<T>(value: T): T {
  value = supported(raw(value));
  if (!isObject(value) || !isPlain(value)) return value;
  if (Array.isArray(value)) return value.map((item) => clone(item)) as T;
  const copy = { ...value } as Record<string, unknown>;
  for (const key of Object.keys(copy)) {
    if (Object.getOwnPropertyDescriptor(value, key)?.get) {
      throw new Error(`State property "${key}" is a getter. Use computed() for derived values.`);
    }
    copy[key] = clone(copy[key]);
  }
  return copy as T;
}

/**
 * Creates local reactive state from a plain object or array. Nested plain
 * objects and arrays are reactive too. The initial value is copied, so it can
 * be a shared constant.
 */
export function state<T extends object>(initial: T): T {
  assertSetup("state()");
  if (!isObject(initial) || !isPlain(supported(initial))) {
    throw new TypeError("state() needs a plain object or array, such as state({ value: 0 }).");
  }
  const proxy = wrap(clone(initial));
  dev.on?.("state", owner, proxy);
  return proxy;
}

/** A shallow reactive object that only its creator can change, through the returned function. */
export function fields<T extends object>(target: T, label: string): [readonly: T, update: (patch: Partial<T>) => void] {
  const handler = new Handler(label);
  return [
    new Proxy(target, handler),
    (patch) => {
      for (const key of Object.keys(patch)) handler.write(target, key, patch[key as keyof T]);
    },
  ];
}

/** Subscribes to an array as a whole and returns its (reactive) items. */
export function readItems<T>(list: readonly T[]): readonly T[] {
  if (!Array.isArray(list)) throw new TypeError("each() needs an array");
  void list.length;
  const items = raw(list);
  return items === list ? list : items.map(wrap);
}
