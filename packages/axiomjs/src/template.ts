import { Control, type Binding } from "./bind.js";
import { evaluate, report, type Owner } from "./reactive.js";
import { View, dispose, firstOf, lastOf, patch, type Block, type Content } from "./view.js";

const CHILD = 0;
const ATTRIBUTE = 1;
const BOOLEAN = 2;
const PROPERTY = 3;
const EVENT = 4;
const BIND = 5;
const REF = 6;

interface Part {
  readonly kind: number;
  readonly name: string;
  /** Index of the first value, and how many values this part uses. */
  readonly index: number;
  readonly count: number;
  /** Static text around the values, when an attribute mixes both. */
  readonly text: string[] | undefined;
  /** Child indexes leading to the node; undefined when it is the previous part's node. */
  readonly path: number[] | undefined;
}

/** A parsed template, shared by every place that renders it. */
interface Template {
  readonly strings: TemplateStringsArray;
  readonly root: Node;
  readonly parts: Part[];
  /** The part that renders the first/last top-level node, or -1 when that node is static. */
  readonly head: number;
  readonly tail: number;
}

const HOLE = /axiom\$(\d+)\$/;
const UNSAFE_NAME = /^(on.*|innerHTML|outerHTML|srcdoc)$/i;
/** Includes the attributes with which SVG animations set a URL. */
const URL_NAME = /^((xlink:)?href|src|action|formaction|data|values|from|to|by)$/i;
const templates = new WeakMap<TemplateStringsArray, Template>();

/** Declares a view. Values are inert: text is never parsed as HTML. */
export function html(strings: TemplateStringsArray, ...values: unknown[]): View {
  return new TemplateView(strings, values);
}

class TemplateView extends View {
  constructor(readonly strings: TemplateStringsArray, readonly values: unknown[]) {
    super();
  }
  create(owner: Owner): Block {
    return new Instance(this, owner);
  }
}

function fail(strings: TemplateStringsArray, index: number, problem: string): never {
  const before = strings.slice(0, index + 1).join("${…}").replace(/\s+/g, " ").slice(-60);
  throw new SyntaxError(`${problem} (in template \`…${before}\${…}\`)`);
}

/** Joins the template with markers, recording the attribute (if any) that each value belongs to. */
function scan(strings: TemplateStringsArray): [markup: string, names: string[]] {
  const names: string[] = [];
  let markup = "";
  let inTag = false;
  let inComment = false;
  let quote = "";
  let word = "";
  let lastWord = "";
  let attribute = "";
  strings.forEach((text, index) => {
    const hole = index < strings.length - 1;
    for (let i = 0; i < text.length; i++) {
      const char = text[i]!;
      if (inComment) {
        if (char === ">" && text.slice(i - 2, i) === "--") inComment = false;
      } else if (!inTag) {
        if (char !== "<") continue;
        word = lastWord = attribute = "";
        if (text.startsWith("!--", i + 1)) inComment = true;
        else if (hole && /^\/?$/.test(text.slice(i + 1))) fail(strings, index, "An element name cannot be a value");
        else inTag = /[a-z/]/i.test(text[i + 1] ?? "");
      } else if (quote) {
        if (char === quote) quote = word = attribute = "";
      } else if (char === '"' || char === "'") quote = char;
      else if (char === ">") inTag = false;
      else if (char === "=" && !attribute) {
        attribute = word || lastWord;
        word = "";
      } else if (/\s/.test(char)) {
        if (word) {
          lastWord = word;
          word = attribute = "";
        }
      } else word += char;
    }
    markup += text;
    if (!hole) return;
    if (inComment) fail(strings, index, "A comment cannot contain a value");
    const marker = `axiom$${index}$`;
    if (inTag) {
      if (!attribute) fail(strings, index, "A value inside a tag must follow an attribute name, such as title=${…}");
      names[index] = attribute;
      markup += marker;
      word = marker;
    } else markup += `<!--${marker}-->`;
  });
  // Line breaks and indentation around a template are formatting, not content.
  return [markup.replace(/^\s*\n\s*|\s*\n\s*$/g, ""), names];
}

function kindOf(name: string): [kind: number, name: string] {
  if (name[0] === "@") return [EVENT, name.slice(1)];
  if (name[0] === ".") return [PROPERTY, name.slice(1)];
  if (name[0] === "?") return [BOOLEAN, name.slice(1)];
  if (name.startsWith("bind:")) return [BIND, name.slice(5)];
  return [name === "ref" ? REF : ATTRIBUTE, name];
}

function prepare(strings: TemplateStringsArray): Template {
  const [markup, names] = scan(strings);
  const template = document.createElement("template");
  template.innerHTML = markup;
  const { content } = template;
  if (!content.firstChild) content.append("");
  const single = content.childNodes.length === 1 && content.firstChild instanceof Element;
  const parts: Part[] = [];
  let found = 0;

  const addAttributes = (element: Element, path: number[]) => {
    let at: number[] | undefined = path;
    for (const { name: lowerCased, value } of [...element.attributes]) {
      const pieces = value.split(HOLE);
      if (pieces.length < 2) continue;
      const index = Number(pieces[1]);
      const full = names[index]!;
      const [kind, name] = kindOf(full);
      const text = pieces.filter((_, i) => i % 2 === 0);
      const whole = text.length === 2 && !text[0] && !text[1];
      if (kind !== ATTRIBUTE && !whole) fail(strings, index, `"${full}" takes exactly one value`);
      if (element.localName === "script") fail(strings, index, "A <script> cannot contain values");
      if (kind < EVENT && UNSAFE_NAME.test(name)) {
        fail(strings, index, /^on/i.test(name) ? `"${full}" cannot be set. Use @${name.slice(2).toLowerCase()}=\${handler}` : `"${full}" cannot be set, because it would run untrusted HTML`);
      }
      if (kind === BIND && !/^(value|checked|group)$/.test(name)) fail(strings, index, `"${full}" is unknown. Use bind:value, bind:checked or bind:group`);
      element.removeAttribute(lowerCased);
      parts.push({ kind, name, index, count: text.length - 1, text: whole ? undefined : text, path: at });
      at = undefined;
      found += text.length - 1;
    }
  };

  const walk = (parent: Node, path: number[]) => {
    [...parent.childNodes].forEach((node, i) => {
      const at = single && parent === content ? path : [...path, i];
      if (node instanceof Element) {
        addAttributes(node, at);
        walk(node, at);
        return;
      }
      const hole = HOLE.exec((node as CharacterData).data);
      if (!hole) return;
      const index = Number(hole[1]);
      // HTML keeps the marker of a script or style as text, but SVG parses it into a comment like any other.
      const raw = node instanceof Comment ? (parent as Element).closest?.("script, style") : parent;
      if (raw) fail(strings, index, `<${raw.nodeName.toLowerCase()}> cannot contain a value. Bind a property or attribute instead`);
      // An empty text node marks the place, and then holds the text itself.
      node.replaceWith(new Text());
      parts.push({ kind: CHILD, name: "", index, count: 1, text: undefined, path: at });
      found++;
    });
  };
  walk(content, []);
  if (found < strings.length - 1) fail(strings, found, "A value is in an unsupported position");

  const edge = (position: number) => parts.findIndex(({ kind, path }) => !single && kind === CHILD && path!.length === 1 && path![0] === position);
  return { strings, root: single ? content.firstChild! : content, parts, head: edge(0), tail: edge(content.childNodes.length - 1) };
}

function locate(root: Node, path: number[]): Node {
  let node = root;
  for (let steps of path) {
    node = node.firstChild!;
    while (steps--) node = node.nextSibling!;
  }
  return node;
}

/** A mounted template. It is also the listener for all of its events, so updates never touch listeners. */
class Instance implements Block, EventListenerObject {
  readonly template: Template;
  /** Per part: its element, its rendered content, or its two-way control. */
  readonly slots: (Content | Control)[];
  readonly start: Node;
  readonly end: Node;
  values: unknown[] | undefined = undefined;

  constructor({ strings, values }: TemplateView, readonly owner: Owner) {
    let template = templates.get(strings);
    if (!template) templates.set(strings, (template = prepare(strings)));
    this.template = template;
    const root = document.importNode(template.root, true);
    const fragment = root.nodeType === 11;
    this.start = fragment ? root.firstChild! : root;
    this.end = fragment ? root.lastChild! : root;
    const slots: Node[] = (this.slots = []);
    for (const { path } of template.parts) slots.push(path ? locate(root, path) : slots[slots.length - 1]!);
    this.update(values);
  }

  get first(): Node {
    const { head } = this.template;
    return head < 0 ? this.start : firstOf(this.slots[head] as Content);
  }

  get last(): Node {
    const { tail } = this.template;
    return tail < 0 ? this.end : lastOf(this.slots[tail] as Content);
  }

  accept(view: View): boolean {
    if (!(view instanceof TemplateView) || view.strings !== this.template.strings) return false;
    this.update(view.values);
    return true;
  }

  update(values: unknown[]): void {
    const old = this.values;
    const { parts } = this.template;
    this.values = values;
    let late = false;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i]!.kind < BIND) this.commit(parts[i]!, i, old);
      else late = true;
    }
    // Controls and refs expect the element's children and attributes to be in place.
    if (late) for (let i = 0; i < parts.length; i++) if (parts[i]!.kind >= BIND) this.commit(parts[i]!, i, old);
  }

  /** One failing binding is reported without affecting the others. */
  commit(part: Part, slot: number, old: unknown[] | undefined): void {
    const { kind, name, index, count, text } = part;
    const values = this.values!;
    // The user can change these two, so compare with the control instead of the last value.
    const live = kind === PROPERTY && (name === "value" || name === "checked");
    if (old && !live) {
      let i = index;
      while (i < index + count && Object.is(values[i], old[i])) i++;
      if (i === index + count) return;
    }
    const element = this.slots[slot] as any;
    let value = values[index] as any;
    try {
      if (kind === CHILD) this.slots[slot] = patch(element, value, this.owner);
      else if (kind === ATTRIBUTE) {
        if (text) value = text.reduce((all, piece, i) => all + textFor(name, values[index + i - 1]) + piece);
        setAttribute(element, name, value);
      } else if (kind === BOOLEAN) element.toggleAttribute(name, !!value);
      else if (kind === PROPERTY) {
        if (name === "value") value ??= "";
        if (URL_NAME.test(name)) assertSafeUrl(element, name, String(value));
        if (!live || element[name] !== value) element[name] = value;
      } else if (kind === EVENT) {
        if (value && typeof value !== "function") throw new TypeError("an event needs a function, such as @click=${() => save()}");
        if (!old) element.addEventListener(name, this);
      } else if (kind === BIND) {
        if (element instanceof Control) element.connect(value);
        else this.slots[slot] = new Control(element, name, value as Binding<unknown>, this.owner);
      } else if (!old) evaluate(undefined, () => value(element), false);
    } catch (error) {
      report(error, this.owner, name ? `Binding "${name}" failed` : "Content failed to render");
    }
  }

  handleEvent(event: Event): void {
    const index = this.template.parts.findIndex((part, i) => part.kind === EVENT && part.name === event.type && this.slots[i] === event.currentTarget);
    const handler = this.values?.[this.template.parts[index]!.index] as ((this: unknown, event: Event) => void) | undefined;
    try {
      handler?.call(event.currentTarget, event);
    } catch (error) {
      report(error, this.owner, `Event handler @${event.type} failed`);
    }
  }

  dispose(): void {
    // Dropping the values releases every handler; the elements go with the DOM.
    this.values = undefined;
    const { parts } = this.template;
    for (let i = 0; i < parts.length; i++) {
      const { kind } = parts[i]!;
      const slot = this.slots[i]!;
      if (kind === CHILD || slot instanceof Control) dispose(slot as Content);
    }
  }
}

function textFor(name: string, value: unknown): string {
  if (value === null || value === undefined || value === false) return "";
  if (typeof value === "object" || typeof value === "function") throw new TypeError(`"${name}" needs text, but received ${typeof value === "object" ? "an object" : "a function"}`);
  return String(value);
}

function setAttribute(element: Element, name: string, value: unknown): void {
  if (typeof value === "boolean") {
    // For ARIA and data attributes "false" is a value, not an absence.
    value = /^(aria|data)-/.test(name) ? String(value) : value ? "" : null;
  }
  if (value === null || value === undefined) {
    element.removeAttribute(name);
    return;
  }
  const text = textFor(name, value);
  if (URL_NAME.test(name)) assertSafeUrl(element, name, text);
  // Unlike the attribute, the CSSOM is allowed by a strict content security policy.
  if (name === "style") (element as HTMLElement).style.cssText = text;
  else element.setAttribute(name, text);
}

/** Rejects URLs that can run code, leaving the attribute unset. */
function assertSafeUrl(element: Element, name: string, url: string): void {
  // Browsers ignore control characters and whitespace when they read the scheme.
  const compact = url.replace(/[\u0000-\u0020]+/g, "");
  // The values of an animation are a list separated by semicolons.
  const scheme = (/^values$/i.test(name) ? /(?:^|;)(javascript|vbscript|data):/i : /^(javascript|vbscript|data):/i).exec(compact)?.[1];
  if (!scheme) return;
  if (/^(img|audio|video|source|track|image)$/.test(element.localName) && /^data:(image|audio|video|text\/vtt)/i.test(compact)) return;
  element.removeAttribute(name);
  throw new Error(`a "${scheme.toLowerCase()}:" URL was blocked because it can run code`);
}
