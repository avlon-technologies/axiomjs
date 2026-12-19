import { Effect, assertSetup, currentOwner, evaluate, fields, messageOf, whenDisposed } from "./reactive.js";

export interface ResourceOptions {
  /** Milliseconds to wait for inputs to stop changing before reloading. Off by default. */
  debounce?: number;
}

export interface Resource<T> {
  /** The latest successful result. It stays available while reloading, and is cleared by an error. */
  readonly data: T | undefined;
  /** Why the latest load failed. Cleared when loading starts again. */
  readonly error: Error | undefined;
  /** True while loading, and while waiting to load after a debounced change. */
  readonly pending: boolean;
  /** Loads again now. Resolves when that load has finished or was replaced. */
  readonly reload: () => Promise<void>;
  /** Stops the current load, keeping the previous data. This is not an error. */
  readonly cancel: () => void;
}

export const toError = (cause: unknown): Error => (cause instanceof Error ? cause : new Error(messageOf(cause), { cause }));

/**
 * Connects asynchronous work to the view. It loads now, and again whenever a
 * reactive value that `load` read before its first `await` changes. Only the
 * most recent load can change the result, and removal aborts `signal`.
 */
export function resource<T>(load: (context: { signal: AbortSignal }) => Promise<T> | T, options: ResourceOptions = {}): Resource<T> {
  assertSetup("resource()");
  const { debounce = 0 } = options;
  let controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    clearTimeout(timer);
    controller?.abort();
  };

  const start = async (): Promise<void> => {
    if (loader.disposed) return;
    stop();
    const { signal } = (controller = new AbortController());
    update({ pending: true, error: undefined });
    try {
      const data = await evaluate(loader, () => load({ signal }), false);
      if (!signal.aborted) update({ data, pending: false });
    } catch (cause) {
      if (!signal.aborted) update({ data: undefined, error: toError(cause), pending: false });
    }
  };

  class Loader extends Effect {
    override execute(): void {
      if (!controller || !debounce) {
        void start();
        return;
      }
      stop();
      // Not evaluated yet, so it stays subscribed to the inputs of the previous load.
      this.settle();
      update({ pending: true });
      timer = setTimeout(start, debounce);
    }
  }

  const [view, update] = fields<{ data: T | undefined; error: Error | undefined; pending: boolean; reload: () => Promise<void>; cancel: () => void }>(
    {
      data: undefined,
      error: undefined,
      pending: true,
      reload: () => start(),
      cancel: () => {
        stop();
        update({ pending: false });
      },
    },
    "Resource values",
  );
  const loader = new Loader(() => {}, currentOwner());
  whenDisposed(() => {
    loader.dispose();
    stop();
  });
  loader.execute();
  return view;
}
