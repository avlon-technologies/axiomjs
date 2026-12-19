import { Reaction, evaluate, report, rerun, type Owner } from "./reactive.js";

/** A writable reference that connects a control to state. */
export interface Binding<T> {
  get(): T;
  set(value: T): void;
  /** Called when the user leaves the control. */
  touch?(): void;
  /** When present, keeps the control's `aria-invalid` up to date. */
  invalid?(): boolean;
}

/** Binds a control to a property of local state: `bind(user, "name")`. */
export function bind<T extends object, K extends keyof T>(object: T, key: K): Binding<T[K]>;
/** Binds a control through explicit functions, for example to dispatch a store action. */
export function bind<T>(get: () => T, set: (value: T) => void): Binding<T>;
export function bind(source: any, target: any): Binding<any> {
  return typeof source === "function"
    ? { get: source, set: target }
    : { get: () => source[target], set: (value) => void (source[target] = value) };
}

/** Keeps one native control and one binding in agreement, in both directions. */
export class Control extends Reaction implements EventListenerObject {
  #binding: Binding<unknown> | undefined;
  #composing = false;
  readonly #observer: MutationObserver | undefined;

  constructor(readonly element: HTMLInputElement, readonly name: string, binding: Binding<unknown>, owner: Owner) {
    super(owner);
    this.connect(binding);
    for (const type of ["input", "blur", "compositionstart", "compositionend"]) element.addEventListener(type, this);
    if (element.localName === "select") {
      // Options that arrive later must still reflect the bound value.
      this.#observer = new MutationObserver(() => rerun(this));
      this.#observer.observe(element, { childList: true, subtree: true });
    }
  }

  connect(binding: Binding<unknown>): void {
    if (typeof binding?.get !== "function") {
      throw new TypeError(`bind:${this.name} needs a binding, such as bind:${this.name}=\${bind(user, "name")}`);
    }
    this.#binding = binding;
    this.execute();
  }

  get label(): string {
    return "Binding";
  }

  execute(): void {
    const { element, name } = this;
    const binding = this.#binding!;
    try {
      const [value, invalid] = evaluate(this, () => [binding.get(), binding.invalid?.()] as const);
      if (invalid !== undefined) element.setAttribute("aria-invalid", String(invalid));
      // Writing during composition would cancel what the user is typing.
      if (this.#composing) return;
      if (name === "checked") element.checked = !!value;
      else if (name === "group") element.checked = value === element.value;
      else this.#write(value);
    } catch (error) {
      report(error, this, `Binding "bind:${name}" failed`);
    }
  }

  get #numeric(): boolean {
    return /^(number|range)$/.test(this.element.type);
  }

  #read(): unknown {
    const { element } = this;
    if (this.name === "checked") return element.checked;
    if (element.type === "select-multiple") return Array.from((element as unknown as HTMLSelectElement).selectedOptions, (option) => option.value);
    if (this.name === "value" && this.#numeric) return Number.isNaN(element.valueAsNumber) ? null : element.valueAsNumber;
    return element.value;
  }

  #write(value: unknown): void {
    const { element } = this;
    if (Array.isArray(value)) {
      for (const option of (element as unknown as HTMLSelectElement).options) option.selected = value.includes(option.value);
      return;
    }
    // Compare what the control means, not its text, so "1." survives while typing a number.
    if (this.#read() === (value ?? (this.#numeric ? null : ""))) return;
    const { selectionStart, selectionEnd } = element;
    element.value = value === null || value === undefined ? "" : String(value);
    if (typeof selectionStart === "number" && element === document.activeElement) element.setSelectionRange(selectionStart, selectionEnd);
  }

  handleEvent({ type }: Event): void {
    if (this.disposed) return;
    const binding = this.#binding!;
    if (type === "blur") {
      if (!binding.touch) return;
      if (!document.querySelector(":active")) return binding.touch();
      // A message that appears while a button is pressed can move the button and lose the click.
      const released = new AbortController();
      const touch = () => {
        released.abort();
        setTimeout(() => this.disposed || binding.touch!());
      };
      for (const end of ["pointerup", "pointercancel"]) addEventListener(end, touch, { capture: true, signal: released.signal });
      return;
    }
    if (type === "compositionstart") this.#composing = true;
    if (type === "compositionend") {
      // Some browsers send the final input event only after this one, so let it arrive first.
      setTimeout(() => {
        this.#composing = false;
        rerun(this);
      });
    }
    if (type !== "input") return;
    if (this.name !== "group" || this.element.checked) {
      try {
        binding.set(this.#read());
      } catch (error) {
        report(error, this, `Binding "bind:${this.name}" could not change its value`);
      }
    }
    // If the change was adjusted or rejected, the control shows the actual state again.
    rerun(this);
  }

  override dispose(): void {
    this.#observer?.disconnect();
    super.dispose();
  }
}
