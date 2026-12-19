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
  /** Called when a change reaches a target that already waits to run. */
  wake(): void {}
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
    if (previous < status) target.status = status;
    if (previous === CLEAN) target.stale();
    else target.wake();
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
  #heard = 0;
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

  /** Waiting readers hear of every cause, but of each only once. */
  override wake(): void {
    const { id } = now();
    if (this.#heard === id) return;
    this.#heard = id;
    for (let link = this.subs; link; link = link.nextSub) link.target.wake();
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
  readonly app: App;
  readonly onError?: ((error: Error) => void) | undefined;
}

/**
 * The chain of changes that led to some work: how often it went through each
 * application, latest first. It starts with a change from outside, whose number
 * is `root`. An endless update must go through some application without end,
 * while one that merely follows a loop appears only a few times in each chain.
 */
class Trace {
  readonly id = ++ids;
  constructor(
    readonly root: number,
    readonly app?: App,
    readonly count = 0,
    readonly depth = 0,
    readonly up?: Trace,
  ) {}

  countOf(app: App): number {
    for (let at: Trace | undefined = this; at; at = at.up) if (at.app === app) return at.count;
    return 0;
  }

  without(app: App): Trace {
    return this.app === app ? this.up! : new Trace(this.root, this.app, this.count, this.depth, this.up!.without(app));
  }
}

/** The unit of isolation: one mounted application, or one effect outside of any. */
export class App implements Owner {
  readonly owner = undefined;
  readonly app = this;
  /** What was caused in one round. Applications mounted during an update share it, so they cannot multiply either. */
  readonly tally: { round: number; work: number; over: number } = running ? running.app.tally : { round: 0, work: 0, over: 0 };
  /** The work that waits while the application is stopped. */
  held: Reaction[] | undefined = undefined;
  #stopped = 0;

  constructor(readonly onError?: ((error: Error) => void) | undefined) {}

  stop(root: number): void {
    this.held = [];
    this.#stopped = root;
  }

  /** Continues stopped work, unless this change still follows from what was stopped. */
  wake(): void {
    const { held } = this;
    if (!held || now().root <= this.#stopped) return;
    this.held = undefined;
    for (const reaction of held) {
      reaction.cause = now();
      reaction.enqueue();
    }
  }
}

/** Work that runs again, in creation order, when something it read changes. */
export abstract class Reaction extends Target implements Owner {
  readonly id = ++ids;
  readonly owner: Owner | undefined;
  readonly app: App;
  /** Why it waits to run. */
  cause: Trace | undefined = undefined;
  cleanups: (() => void)[] | undefined = undefined;

  constructor(by: Owner | undefined) {
    super();
    this.owner = by;
    this.app = by ? by.app : new App();
    charge();
  }

  abstract execute(): void;

  enqueue(): void {
    enqueue(this, queue);
  }

  stale(): void {
    charge();
    this.app.wake();
    this.cause = now();
    this.enqueue();
  }

  /** With several reasons to run, the one that went through this application least counts. */
  override wake(): void {
    this.app.wake();
    if (this.cause && now().countOf(this.app) < this.cause.countOf(this.app)) this.cause = now();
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

  override enqueue(): void {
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

/** How often one chain of changes may go through one application, and through all of them. */
const MAX_ROUNDS = 1000;
const MAX_DEPTH = 5000;
/**
 * What an application may cause in one round. Large data arrives early in a
 * chain, so the allowance shrinks with its length: only growth exceeds it.
 */
const allowance = (rounds: number): number => Math.max(20_000, 400_000 / rounds);
/** Rounds after which the browser is given a turn. */
const TURNS = 200;
/** Taken now, so that tests with simulated timers do not hold up updates. */
const later = globalThis.setTimeout;

let queue: Reaction[] = [];
let effects: Reaction[] = [];
let pending: Promise<void> | undefined;
let flushing = false;
let round = 0;

/** The reaction whose code runs during a flush. Undefined means that a change comes from outside. */
let running: Reaction | undefined;
/** Why it runs, and how often that chain has now gone through its application. */
let cause: Trace;
let rounds = 0;
/** The cause of whatever changes now, created when something does. */
let trace: Trace | undefined;
let roots = 0;

function now(): Trace {
  return (trace ??= running
    ? new Trace(cause.root, running.app, rounds, cause.depth + 1, rounds > 1 ? cause.without(running.app) : cause)
    : new Trace(++roots));
}

/** Counts work that is queued or created. What follows directly from an outside change is finite, so it is free. */
function charge(): void {
  if (!running || !cause.depth) return;
  const { tally } = running.app;
  if (tally.round !== round) {
    tally.round = round;
    tally.work = 0;
  }
  if (++tally.work > allowance(rounds)) tally.over = cause.root;
}

function enqueue(reaction: Reaction, into: Reaction[]): void {
  into.push(reaction);
  if (!flushing) pending ??= Promise.resolve().then(() => flush(true));
}

/** Schedules another run even though nothing the reaction read has changed. */
export function rerun(reaction: Reaction): void {
  if (reaction.disposed) return;
  const idle = reaction.status === CLEAN;
  reaction.status = DIRTY;
  if (idle) reaction.stale();
  else reaction.wake();
}

/** The same, but for a reason inside the framework, which does not continue a stopped application. */
export function refresh(reaction: Reaction): void {
  if (reaction.disposed || reaction.status !== CLEAN) return;
  reaction.status = DIRTY;
  reaction.cause = now();
  reaction.enqueue();
}

/** Rounds since the browser last had a turn, counted roughly, and the turn that has been asked for. */
let turns = 0;
let turn: Promise<void> | undefined;

function askForTurn(): void {
  turn ??= new Promise((done) => {
    later(() => {
      turns = 0;
      turn = undefined;
      done();
    });
  });
}

function run(reaction: Reaction): void {
  const { app } = reaction;
  // It may be up to date already, because its parent has updated it since it was queued.
  if (reaction.disposed || reaction.status === CLEAN) return;
  if (app.held) {
    app.held.push(reaction);
    return;
  }
  running = reaction;
  cause = reaction.cause!;
  trace = undefined;
  // Every application shares this loop, so nothing may escape from one of them.
  try {
    rounds = cause.countOf(app) + 1;
    if (rounds > MAX_ROUNDS || cause.depth >= MAX_DEPTH || cause.root <= app.tally.over) {
      app.stop(cause.root);
      app.held!.push(reaction);
      report(new Error("changes keep causing more changes. The rest waits for the next change from outside"), reaction, `Application stopped in round ${cause.depth + 1} of an update`);
    } else {
      reaction.update();
      if (reaction.status === CLEAN) reaction.cause = undefined;
    }
  } catch (error) {
    report(error, reaction, "Update failed");
  }
  running = trace = undefined;
}

/** With `yields`, work that goes on for long continues after a turn of the browser. */
export function flush(yields = false): void {
  if (flushing) return;
  flushing = true;
  trace = undefined;
  let rest: Promise<void> | undefined;
  while (queue.length || effects.length) {
    if (turns >= TURNS && yields) {
      rest = turn!.then(() => flush(true));
      break;
    }
    if (++turns >= TURNS / 2) askForTurn();
    round++;
    let batch = queue;
    if (batch.length) queue = [];
    else {
      batch = effects;
      effects = [];
    }
    // Parents are created before children, so they update (or remove) them first.
    batch.sort((a, b) => a.id - b.id);
    batch.forEach(run);
  }
  flushing = false;
  pending = rest;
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
  if (owner) {
    reaction.app.wake();
    reaction.cause = now();
    reaction.enqueue();
  }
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
