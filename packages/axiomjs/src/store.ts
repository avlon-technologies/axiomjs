import { assertWritable, evaluate, fields, isObject, isPlain, raw, report, whenDisposed } from "./reactive.js";

export type DeepReadonly<T> = T extends (...args: never[]) => unknown ? T : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

type Transitions<S> = Record<string, (draft: S, ...args: any[]) => unknown>;

export interface StoreDefinition<S extends object, A extends Transitions<S>> {
  /** Identifies the store in errors and diagnostics. */
  name?: string;
  /** Initial state: plain objects, arrays and primitive values. It is copied. */
  state: S;
  /** Synchronous transitions. Each may change its draft; nothing else is affected until it returns. */
  actions: A;
  /** Validates a transition before it is committed. Throw to reject it. */
  check?: (next: DeepReadonly<S>, action: { name: string; args: readonly unknown[] }) => void;
}

/** Carries the state type of a store; it does not exist at run time. */
declare const STATE: unique symbol;

export type Store<S extends object = object, A = {}> = DeepReadonly<S> & { readonly [STATE]?: S } & {
  readonly [K in keyof A]: A[K] extends (draft: any, ...args: infer P) => unknown ? (...args: P) => void : never;
};

type StateOf<T> = T extends { readonly [STATE]?: infer S } ? NonNullable<S> : never;

/** What an observer learns about an action. Everything in it is frozen. */
export interface ActionRecord {
  readonly store: string;
  readonly action: string;
  readonly args: readonly unknown[];
  readonly outcome: "committed" | "unchanged" | "failed";
  readonly before: unknown;
  readonly after: unknown;
  readonly error?: unknown;
  /** False when an argument was not plain data, so the action cannot be repeated from its record. */
  readonly replayable: boolean;
}

interface Core {
  readonly definition: StoreDefinition<any, any>;
  readonly observers: Set<(record: ActionRecord) => void>;
  current(): object;
  transition(action: string, args: readonly unknown[], run: (draft: any) => unknown): void;
}

const cores = new WeakMap<object, Core>();

export function coreOf(store: object): Core {
  const core = cores.get(store);
  if (!core) throw new TypeError("Expected a store created with store().");
  return core;
}

const DRAFT = Symbol("draft");

interface Draft {
  readonly base: object;
  /** A shallow copy that receives all changes. */
  readonly copy: any;
  /** True when `base` is already committed, so children that were not touched need no check. */
  readonly committed: boolean;
  proxy: object;
  result: unknown;
}

/** The drafts of one transition. Changes go to copies; `commit` turns them into new frozen state. */
class Drafts implements ProxyHandler<any> {
  readonly #drafts = new Map<object, Draft>();
  readonly #byCopy = new Map<object, Draft>();
  done = false;

  open(value: object, committed: boolean): object {
    let draft = this.#drafts.get(value);
    if (!draft) {
      const copy = Array.isArray(value) ? value.slice() : { ...value };
      draft = { base: value, copy, committed, proxy: new Proxy(copy, this), result: undefined };
      this.#drafts.set(value, draft);
      this.#byCopy.set(copy, draft);
    }
    return draft.proxy;
  }

  get(copy: any, key: PropertyKey): unknown {
    if (this.done) throw new Error("A draft was used after its action finished. Read the store itself, or call another action.");
    const draft = this.#byCopy.get(copy)!;
    if (key === DRAFT) return draft.base;
    const value = raw(copy[key]);
    if (!isObject(value) || !Object.hasOwn(copy, key) || (value as any)[DRAFT] || !isPlain(value)) return value;
    return this.open(value, draft.committed && (draft.base as any)[key] === value);
  }

  set(copy: any, key: PropertyKey, value: any): boolean {
    if (this.done) throw new Error("A draft was changed after its action finished. Call another action instead.");
    copy[key] = isObject(value) ? ((value as any)[DRAFT] ?? raw(value)) : value;
    return true;
  }

  /** Freezes `value`, reusing every part that equals what was there before. `path` is for error messages. */
  commit(value: unknown, path: string, previous?: unknown, depth = 0): unknown {
    if (!isObject(value)) {
      if (typeof value === "function" || typeof value === "symbol") throw new TypeError(`${path} is a ${typeof value}. Store data must be plain objects, arrays and primitive values.`);
      return value;
    }
    const base: any = (value as any)[DRAFT] ?? raw(value);
    const draft = this.#drafts.get(base);
    if (draft?.result) return draft.result;
    const source = draft ? draft.copy : base;
    if (!isPlain(source)) throw new TypeError(`${path} is a ${source.constructor?.name ?? "special object"}. Store data must be plain objects, arrays and primitive values.`);
    if (depth > 200) throw new TypeError(`${path} is circular or nested too deeply.`);
    const result: any = Array.isArray(source) ? source.slice() : { ...source };
    const keys = Object.keys(result);
    const candidates = [base, previous].filter((old) => isObject(old) && Object.isFrozen(old) && Array.isArray(old) === Array.isArray(source) && Object.keys(old).length === keys.length);
    for (const key of keys) {
      const child = source[key];
      const untouched = draft?.committed && child === base[key] && !this.#drafts.has(child);
      const next = untouched ? child : this.commit(child, `${path}.${key}`, (previous as any)?.[key], depth + 1);
      result[key] = next;
    }
    const committed = candidates.find((old) => keys.every((key) => Object.hasOwn(old, key) && Object.is(old[key], result[key]))) ?? Object.freeze(result);
    if (draft) draft.result = committed;
    return committed;
  }
}

/** A frozen copy of plain data. Throws when the value contains anything else. */
export const freeze = <T>(value: T, path: string): T => new Drafts().commit(value, path) as T;

/**
 * Creates shared state that changes only through named actions. Read state and
 * call actions directly on the store: `cart.lines`, `cart.add(product)`.
 */
export function store<S extends object, A extends Transitions<S>>(definition: StoreDefinition<S, A>): Store<S, A> {
  const { name = "store", actions, check } = definition;
  const observers: Core["observers"] = new Set();
  let current = freeze(definition.state, name) as Record<string, unknown>;

  const transition: Core["transition"] = (action, args, run) => {
    assertWritable();
    const before = current;
    const drafts = new Drafts();
    let failed = false;
    let error: unknown;
    try {
      // Evaluating locked keeps transitions free of side effects on other state.
      const result = evaluate(undefined, () => run(drafts.open(before, true)));
      if (result instanceof Promise) {
        result.catch(() => {});
        throw new Error("actions must be synchronous. Await first, then call an action with the result");
      }
      const next = drafts.commit(before, name, before) as typeof current;
      for (const key of Object.keys(next)) {
        if (!Object.hasOwn(target, key)) throw new Error(`"${key}" is not declared. Add it to the store's initial state`);
      }
      if (check && next !== before) evaluate(undefined, () => check(next as DeepReadonly<S>, { name: action, args }));
      current = next;
    } catch (cause) {
      failed = true;
      error = new Error(`Action "${action}" of store "${name}" failed: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    }
    drafts.done = true;
    if (current !== before) {
      const changes: Record<string, unknown> = {};
      for (const key of Object.keys(before)) changes[key] = current[key];
      update(changes as object);
    }
    if (observers.size) {
      let replayable = true;
      let recorded: readonly unknown[];
      try {
        recorded = freeze(args, "arguments");
      } catch {
        replayable = false;
        recorded = args.map((arg) => `(${isObject(arg) ? arg.constructor?.name : typeof arg})`);
      }
      const outcome = failed ? "failed" : current === before ? "unchanged" : "committed";
      const record: ActionRecord = Object.freeze({ store: name, action, args: recorded, outcome, before, after: current, replayable, ...(failed && { error }) });
      for (const observer of [...observers]) {
        try {
          evaluate(undefined, () => observer(record), false);
        } catch (cause) {
          report(cause, undefined, `Observer of store "${name}" failed`);
        }
      }
    }
    if (failed) throw error;
  };

  const target: Record<string, unknown> = { ...current };
  for (const [action, run] of Object.entries(actions)) {
    if (action in target) throw new Error(`Store "${name}" uses "${action}" for both state and an action. Rename one of them.`);
    target[action] = (...args: unknown[]) => {
      // An action used directly as an event handler receives no payload.
      const payload = args.filter((arg) => !(arg instanceof Event));
      transition(action, payload, (draft) => run(draft, ...payload));
    };
  }
  const [view, update] = fields<object>(target, `Values of store "${name}"`);
  cores.set(view, { definition, observers, current: () => current, transition });
  return view as Store<S, A>;
}

/** The complete committed state. It is frozen, and never changes after later actions. */
export function snapshot<T extends object>(store: T): DeepReadonly<StateOf<T>> {
  const { current } = coreOf(store);
  // Reading each property subscribes the caller to the whole state.
  for (const key of Object.keys(current())) void (store as Record<string, unknown>)[key];
  return current() as DeepReadonly<StateOf<T>>;
}

/** Replaces state from a snapshot. Observers see it as the action "@restore". */
export function restore<T extends object>(store: T, state: Partial<DeepReadonly<StateOf<T>>>): void {
  coreOf(store).transition("@restore", [], (draft) => void Object.assign(draft, state));
}

/**
 * Calls `observer` after every action of a store, including failed ones.
 * Returns a function that stops it; inside a component it also stops on removal.
 */
export function observe(store: object, observer: (record: ActionRecord) => void): () => void {
  const { observers } = coreOf(store);
  const own = (record: ActionRecord) => observer(record);
  observers.add(own);
  const stop = () => void observers.delete(own);
  whenDisposed(stop);
  return stop;
}
