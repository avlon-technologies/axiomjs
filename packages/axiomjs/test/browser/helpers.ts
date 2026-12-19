import { afterEach } from "vitest";
import { mount, type Component, type View } from "axiomjs";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** Mounts into a new element, collecting errors instead of reporting them globally. */
export function render(app: Component | View, parent: Element = document.body) {
  const host = document.createElement("div");
  parent.append(host);
  const errors: string[] = [];
  const dispose = mount(app, host, { onError: (error) => errors.push(error.message) });
  cleanups.push(() => {
    dispose();
    host.remove();
  });
  const find = <T extends Element = HTMLElement>(selector: string): T => {
    const found = host.querySelector<T>(selector);
    if (!found) throw new Error(`Nothing matches ${selector} in ${host.innerHTML}`);
    return found;
  };
  const all = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)];
  return { host, errors, dispose, find, all, text: () => host.textContent!.replace(/\s+/g, " ").trim() };
}

/** Sets a control's value the way typing does. */
export function type(element: Element, value: string): void {
  (element as HTMLInputElement).value = value;
  element.dispatchEvent(new InputEvent("input", { bubbles: true }));
}
