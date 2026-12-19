import type { Binding } from "./bind.js";
import { clone, computed, fields, isObject, isPlain, settled, state, whenDisposed } from "./reactive.js";
import { toError } from "./resource.js";

/** Messages by field name, plus `form` for a message about the form as a whole. */
export type FormErrors<V> = { readonly [K in keyof V | "form"]?: string | undefined };

export interface FormOptions<V extends object> {
  /** The starting values, which `reset()` restores. They are copied. */
  initial: V;
  /** Returns a message for each invalid field. */
  validate?: (values: Readonly<V>) => FormErrors<V>;
  /** Validation that needs a server. It runs after `validate` passes: when a changed field is left, and before submitting. */
  check?: (values: V, context: { signal: AbortSignal }) => Promise<FormErrors<V> | void>;
  /** Sends valid values. Throw `FormError` for messages that belong to fields; any other failure becomes `error`. */
  submit: (values: V, context: { signal: AbortSignal }) => unknown;
  /**
   * When messages first appear: after leaving a field ("blur", the default),
   * while typing ("input"), or not before submitting ("submit").
   */
  validateOn?: "blur" | "input" | "submit";
}

export interface Form<V extends object> {
  /** The current values: ordinary local state. */
  readonly values: V;
  /** Messages to show now. */
  readonly errors: FormErrors<V>;
  readonly touched: Readonly<Partial<Record<keyof V, boolean>>>;
  /** True while the values differ from the initial ones. */
  readonly dirty: boolean;
  /** True when there is no known problem, whether or not its message is shown yet. */
  readonly valid: boolean;
  /** True while `check` is running. */
  readonly validating: boolean;
  readonly submitting: boolean;
  /** True after a successful submission, until the next submission or reset. */
  readonly submitted: boolean;
  /** Why the latest submission failed, when the reason was not a field message. */
  readonly error: Error | undefined;
  /** Connects a control to a value: `bind:value=${profile.field("name")}`. Also maintains `touched` and `aria-invalid`. */
  field<K extends keyof V>(name: K): Binding<V[K]>;
  /** Validates and submits. Use it as the form's `@submit` handler. Resolves to whether it succeeded. */
  submit(event?: Event): Promise<boolean>;
  /** Returns to the initial values, or makes `next` the new initial values. */
  reset(next?: V | Event): void;
}

/** Throw from `submit` to show messages that the server returned. */
export class FormError<V = Record<string, unknown>> extends Error {
  override readonly name = "FormError";
  constructor(readonly errors: FormErrors<V>) {
    super("The submitted values were rejected.");
  }
}

function same(a: any, b: any): boolean {
  if (Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b) || !isPlain(a) || !isPlain(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && same((a as any)[key], (b as any)[key]));
}

const hasErrors = (errors: object) => Object.values(errors).some(Boolean);

/** Manages the values, validation and submission of a native form. */
export function form<V extends object>(options: FormOptions<V>): Form<V> {
  type Errors = Partial<Record<keyof V | "form", string>>;
  type Remote = { values: V; errors: Errors };
  const { validate, check, validateOn = "blur" } = options;
  const values = state(options.initial);
  const touched = state<Partial<Record<keyof V, boolean>>>({});
  const [status, update] = fields(
    {
      initial: clone(options.initial),
      attempted: false,
      validating: false,
      submitting: false,
      submitted: false,
      error: undefined as Error | undefined,
      /** Messages from `check` or the server. They apply only to the values they were given for. */
      remote: undefined as Remote | undefined,
    },
    "Form values",
  );
  let checking: AbortController | undefined;
  let checked: Remote | undefined;
  let submission: AbortController | undefined;

  const problems = computed(() => (validate?.(values) ?? {}) as Errors);
  const rejected = computed(() => {
    const { remote } = status;
    const current: Errors = {};
    for (const key of Object.keys(remote?.errors ?? {}) as (keyof Errors)[]) {
      if (key === "form" || same(remote!.values[key as keyof V], values[key as keyof V])) current[key] = remote!.errors[key]!;
    }
    return current;
  });
  const dirty = (key: keyof V) => !same(values[key], status.initial[key]);
  const errors = computed(() => {
    const shown: Errors = {};
    const add = (key: keyof Errors, visible: boolean | undefined) => {
      const message = (visible && problems.value[key]) || rejected.value[key];
      if (message) shown[key] = message;
    };
    for (const key of Object.keys(values) as (keyof V)[]) {
      add(key, status.attempted || (validateOn !== "submit" && touched[key]) || (validateOn === "input" && dirty(key)));
    }
    add("form", status.attempted);
    return shown as FormErrors<V>;
  });

  /** Resolves to the messages for `current`, or undefined when a newer check replaced this one. */
  const runCheck = async (current: V): Promise<Errors | undefined> => {
    if (!check) return {};
    checking?.abort();
    if (!checked || !same(checked.values, current)) {
      const { signal } = (checking = new AbortController());
      update({ validating: true });
      try {
        const found = (await check(current, { signal })) ?? {};
        if (signal.aborted) return;
        checked = { values: current, errors: found as Errors };
      } catch (cause) {
        if (signal.aborted) return;
        update({ validating: false });
        throw cause;
      }
    }
    update({ validating: false, remote: checked });
    return checked!.errors;
  };

  const touch = (key: keyof V) => {
    (touched as Record<keyof V, boolean>)[key] = true;
    if (!check || validateOn === "submit" || status.submitting || !dirty(key) || hasErrors(problems.value)) return;
    runCheck(clone(values)).catch((cause) => update({ error: toError(cause) }));
  };

  const focusInvalid = async (element: EventTarget | null | undefined) => {
    await settled();
    (element as Element | null | undefined)?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  };

  const submit = async (event?: Event): Promise<boolean> => {
    event?.preventDefault();
    if (status.submitting) return false;
    const element = event?.currentTarget;
    update({ attempted: true, submitted: false, error: undefined, remote: undefined });
    if (hasErrors(problems.value)) {
      void focusInvalid(element);
      return false;
    }
    const { signal } = (submission = new AbortController());
    const current = clone(values);
    update({ submitting: true });
    try {
      const found = await runCheck(current);
      if (signal.aborted || !found) return false;
      if (hasErrors(found)) throw new FormError(found);
      await options.submit(clone(current), { signal });
      if (signal.aborted) return false;
      update({ submitting: false, submitted: true });
      return true;
    } catch (cause) {
      if (signal.aborted) return false;
      if (cause instanceof FormError) {
        update({ submitting: false, remote: { values: current, errors: cause.errors as Errors } });
        void focusInvalid(element);
      } else update({ submitting: false, error: toError(cause) });
      return false;
    }
  };

  const stop = () => {
    checking?.abort();
    submission?.abort();
  };
  whenDisposed(stop);

  return {
    values,
    touched,
    get errors() {
      return errors.value;
    },
    get dirty() {
      return !same(values, status.initial);
    },
    get valid() {
      return !hasErrors(problems.value) && !hasErrors(rejected.value);
    },
    get validating() {
      return status.validating;
    },
    get submitting() {
      return status.submitting;
    },
    get submitted() {
      return status.submitted;
    },
    get error() {
      return status.error;
    },
    field: (name) => ({
      get: () => values[name],
      set: (value) => void (values[name] = value),
      touch: () => touch(name),
      invalid: () => !!errors.value[name],
    }),
    submit,
    reset(next) {
      if (next instanceof Event) next.preventDefault();
      else if (next) update({ initial: clone(next) });
      stop();
      checked = undefined;
      const target = values as Record<string, unknown>;
      const initial = clone(status.initial) as Record<string, unknown>;
      for (const key of Object.keys(target)) if (!(key in initial)) delete target[key];
      Object.assign(target, initial);
      for (const key of Object.keys(touched)) delete touched[key as keyof V];
      update({ attempted: false, validating: false, submitting: false, submitted: false, error: undefined, remote: undefined });
    },
  };
}
