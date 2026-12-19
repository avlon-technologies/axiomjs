/**
 * Diagnostics for development and tests, imported from "axiomjs/devtools".
 * Applications that do not import this file do not ship it.
 */
import { clone, dev, isObject, isPlain, raw, state } from "./reactive.js";
import { coreOf, observe, restore, snapshot, store as createStore, type ActionRecord } from "./store.js";
import { ComponentRegion, contentOf } from "./view.js";

export interface HistoryOptions {
  /** How many actions to keep. The default is 50. */
  limit?: number;
  /**
   * Names of sensitive properties, at any depth, to hide from entries. Use an
   * action's name to hide all of its arguments.
   */
  redact?: readonly string[];
}

export interface HistoryEntry extends Omit<ActionRecord, "error"> {
  readonly id: number;
  readonly error?: string;
}

export interface History {
  /** Recent actions, oldest first. Reactive, so a component can display them. */
  readonly entries: readonly HistoryEntry[];
  /** Returns the store to the state after (or before) an entry. Only state changes; nothing is executed again. */
  restore(id: number, moment?: "before" | "after"): void;
  /**
   * Repeats the recorded actions, or a selection of them, in a separate copy of
   * the store and returns its final state. The original store is not involved.
   */
  replay(select?: (entry: HistoryEntry) => boolean): unknown;
  clear(): void;
  stop(): void;
}

const HIDDEN = "[redacted]";

function redactor(names: readonly string[]) {
  const hidden = new Set(names);
  const visit = (value: unknown): unknown => {
    if (!isObject(value)) return value;
    if (Array.isArray(value)) return value.map(visit);
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, hidden.has(key) ? HIDDEN : visit(item)]));
  };
  return { hidden, visit };
}

/** Records the actions of a store, up to a limit. Nothing is recorded before this is called. */
export function createHistory(store: object, { limit = 50, redact = [] }: HistoryOptions = {}): History {
  const { hidden, visit } = redactor(redact);
  const log = state({ entries: [] as HistoryEntry[] });
  const records = new Map<number, ActionRecord>();
  let ids = 0;

  const stop = observe(store, (record) => {
    const id = ++ids;
    records.set(id, record);
    const { error, ...rest } = record;
    log.entries.push(
      Object.freeze({
        ...rest,
        id,
        args: hidden.has(record.action) ? record.args.map(() => HIDDEN) : (visit(record.args) as unknown[]),
        before: visit(record.before),
        after: visit(record.after),
        ...(error !== undefined && { error: String(error) }),
      }),
    );
    if (records.size > limit) records.delete(log.entries.shift()!.id);
  });

  const find = (id: number) => {
    const record = records.get(id);
    if (!record) throw new Error(`History entry ${id} does not exist. It may have passed the limit of ${limit}.`);
    return record;
  };

  return {
    get entries() {
      return log.entries;
    },
    restore: (id, moment = "after") => restore(store, find(id)[moment] as never),
    replay(select = () => true) {
      const { definition, current } = coreOf(store);
      const start = raw(log.entries)[0];
      const copy = createStore({ ...definition, state: (start ? find(start.id).before : current()) as object });
      for (const entry of raw(log.entries)) {
        if (entry.outcome === "failed" || !select(entry)) continue;
        const record = find(entry.id);
        if (record.action === "@restore") restore(copy, record.after as never);
        else if (!record.replayable) throw new Error(`Action "${record.action}" (entry ${entry.id}) cannot be replayed, because an argument was not plain data.`);
        else (copy as Record<string, (...args: unknown[]) => void>)[record.action]!(...record.args);
      }
      return snapshot(copy);
    },
    clear() {
      records.clear();
      log.entries = [];
    },
    stop,
  };
}

export interface ComponentInfo {
  readonly name: string;
  readonly props: Record<string, unknown>;
  /** Copies of the component's local state, in creation order. */
  readonly state: readonly unknown[];
  readonly children: readonly ComponentInfo[];
}

/** Names only: values are never recorded here. */
export interface UpdateInfo {
  readonly type: "change" | "render" | "setup" | "dispose";
  /** The changed property, or the component involved. */
  readonly name: string;
}

export interface Inspector {
  /** The components mounted in an element, with their current inputs and local state. */
  tree(host: Element | ShadowRoot): readonly ComponentInfo[];
  /** Recent changes and the renders they caused, oldest first. */
  readonly updates: readonly UpdateInfo[];
  stop(): void;
}

/** Starts recording component state and updates. Call it before mounting. */
export function inspect({ limit = 200 }: { limit?: number } = {}): Inspector {
  if (dev.on) throw new Error("An inspector is already active. Stop it before starting another.");
  const states = new WeakMap<object, unknown[]>();
  const updates: UpdateInfo[] = [];
  const nameOf = (subject: unknown) => (subject instanceof ComponentRegion ? subject.label.replace(/^Component (?=.)/, "") : "List entry");

  dev.on = (event, subject, detail) => {
    if (event === "state") {
      if (subject) states.set(subject, [...(states.get(subject) ?? []), detail]);
      return;
    }
    const name = event === "change" ? `${subject ? `${String(subject)}: ` : ""}${String(detail)}` : nameOf(subject);
    updates.push({ type: event, name });
    if (updates.length > limit) updates.shift();
  };

  const visit = (content: any): ComponentInfo[] => {
    if (!content || content instanceof Node) return [];
    if (content instanceof ComponentRegion) {
      const props = Object.fromEntries(Object.entries(content.props).map(([key, value]) => [key, isObject(value) && isPlain(value) ? clone(value) : value]));
      return [{ name: nameOf(content), props, state: (states.get(content) ?? []).map(clone), children: visit(content.content) }];
    }
    return [...(content.content ? visit(content.content) : []), ...(content.rows ?? []).flatMap(visit), ...(content.slots ?? []).flatMap(visit)];
  };

  return {
    tree: (host) => visit(contentOf(host)),
    updates,
    stop() {
      dev.on = undefined;
    },
  };
}
