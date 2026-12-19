import { report } from "./reactive.js";
import { observe, restore, snapshot } from "./store.js";

export interface PersistOptions {
  /** The storage key. */
  key: string;
  /** The state properties to save. Nothing else is ever written. */
  include: readonly string[];
  /** Increase when the shape of the saved data changes. */
  version?: number;
  /** Converts data saved by another version, or returns undefined to ignore it. */
  migrate?: (saved: unknown, version: number) => unknown;
  /** Confirms that saved data is usable, beyond the built-in check of top-level types. */
  validate?: (saved: any) => boolean;
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
}

export interface Persistence {
  /** What happened to previously saved data. */
  readonly status: "restored" | "empty" | "incompatible" | "corrupt" | "unavailable";
  /** Deletes the saved data. Later actions save again. */
  clear(): void;
  /** Stops saving. Saved data is kept. */
  stop(): void;
}

const typeOf = (value: unknown) => (Array.isArray(value) ? "array" : typeof value);

/**
 * Saves selected store state as JSON after each change, and restores it now if
 * it is compatible. Unusable data is ignored, and the store keeps its state.
 */
export function persist(store: object, options: PersistOptions): Persistence {
  const { key, include, version = 1, migrate, validate } = options;
  let storage: PersistOptions["storage"];
  let status: Persistence["status"] = "empty";
  const select = () => {
    const state = snapshot(store) as Record<string, unknown>;
    for (const name of include) if (!Object.hasOwn(state, name)) throw new Error(`persist(): the store has no state property "${name}".`);
    return Object.fromEntries(include.map((name) => [name, state[name]]));
  };

  const load = (text: string): Persistence["status"] => {
    let saved: any;
    try {
      saved = JSON.parse(text);
    } catch {
      return "corrupt";
    }
    if (typeof saved?.version !== "number" || !saved.state) return "corrupt";
    try {
      const data = saved.version === version ? saved.state : migrate?.(saved.state, saved.version);
      const current = select();
      const compatible = (name: string) =>
        Object.hasOwn(data, name) && (data[name] === null || current[name] === null || typeOf(data[name]) === typeOf(current[name]));
      if (!data || !include.every(compatible) || (validate && !validate(data))) return "incompatible";
      restore(store, Object.fromEntries(include.map((name) => [name, data[name]])) as never);
      return "restored";
    } catch (error) {
      report(error, undefined, `Saved data "${key}" could not be restored`);
      return "incompatible";
    }
  };

  let last = select();
  try {
    // Merely accessing localStorage can throw when the browser blocks storage.
    storage = options.storage ?? localStorage;
    const text = storage.getItem(key);
    if (text !== null) status = load(text);
    last = select();
  } catch {
    status = "unavailable";
  }

  const stop = observe(store, ({ outcome }) => {
    const next = select();
    if (outcome !== "committed" || include.every((name) => next[name] === last[name])) return;
    last = next;
    try {
      storage?.setItem(key, JSON.stringify({ version, state: next }));
    } catch (error) {
      report(error, undefined, `State could not be saved as "${key}"`);
    }
  });
  return { status, stop, clear: () => storage?.removeItem(key) };
}
