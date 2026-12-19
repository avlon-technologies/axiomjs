# AxiomJS guide

[README](../README.md) | [Vision](../VISION.md)

This guide describes the delivered API. Every example here is type-checked by `npm run check:docs`.

Everything comes from `axiomjs`, and a bundler keeps only what you import. Diagnostics are separate, in `axiomjs/devtools`.

| You want to | Use |
| --- | --- |
| Build a piece of interface | `component`, `html`, `mount` |
| Keep data in a component | `state`, `computed` |
| Show things conditionally, or a list | `when`, `each` |
| Connect a form control | `bind` |
| Run a side effect | `effect`, `onCleanup` |
| Share data between components | `store` |
| Map URLs to views | `createRouter` |
| Validate and submit | `form` |
| Load data | `resource`, `createHttp` |
| Save state in the browser | `persist` |

## Components

```ts
import { component, html, mount, state } from "axiomjs";

const Counter = component((props: { label: string; onChange?: (value: number) => void }) => {
  // Setup: runs once for each mounted instance.
  const count = state({ value: 0 });
  const add = () => {
    count.value++;
    props.onChange?.(count.value);
  };

  // Render: runs again when something it read has changed.
  return () => html`
    <p>${props.label}: ${count.value}</p>
    <button @click=${add}>Add</button>
  `;
});

const App = component(() => () => html`
  ${Counter({ label: "First", onChange: console.log })}
  ${Counter({ label: "Second" })}
`);

const unmount = mount(App, document.querySelector("#app"), { onError: (error) => console.error(error) });
```

- **Setup runs once; render runs many times.** Create state, effects, resources and forms in setup. Creating them while rendering is an error.
- **Inputs are reactive and read-only.** Read them as `props.label` inside render. Destructuring in setup copies the first value, which is right only for inputs that never change.
- **Output** goes through callbacks. **Nested content** is an ordinary input: `Card({ children: html`…` })`, typed as `Renderable`.
- A component may render any number of nodes, or nothing. No wrapper is added.
- **Identity:** a component keeps its state while the same component stays in the same place. Removing it disposes it, and showing it again starts fresh. In lists, identity follows the key.
- `mount` adds to the element and returns a function that removes everything again. To pass inputs to the root, mount a call: `mount(App({ todos }), host)`. Several applications can share a page.
- Name the setup function, as in `component(function Counter() { … })`, to see that name in errors and diagnostics.

## State

```ts
import { computed, effect, settled, state } from "axiomjs";

const order = state({ quantity: 2, price: 15, tags: ["new"] });
const total = computed(() => order.quantity * order.price);

const stop = effect(() => {
  document.title = `Total: ${total.value}`;
  return () => {
    document.title = "Shop";
  };
});

order.quantity++;
order.tags.push("sale");
console.log(total.value); // 45, immediately
await settled(); // now the DOM is updated and effects have run
stop();
```

**When things update.** Computed values are always current when you read them. The DOM and effects update together in a microtask after the current code finishes, so several changes in a row cause one update and nobody sees a half-finished state. Only when updates follow each other 200 times without a pause for the browser does the next one wait for that pause. Await `settled()` in tests, or before measuring or focusing new DOM.

**What can be reactive.** Plain objects and arrays, at any depth, including added and deleted properties. `state` copies its initial value. Other objects, such as `Date`, `File` or class instances, are kept as they are: replacing them updates the view, changing them internally does not. `Map`, `Set` and getters are rejected with an error. An assignment that does not change the value does nothing.

**Computed values** are cached, read-only and free of side effects. They follow reactive values only, so the clock does not update them. If "today" matters, keep it in `state` and set it from a timer in an effect. Changing state in one is an error, as it is while rendering.

**Effects** are for work outside the view. In a component, the first run comes after the DOM is in the page; elsewhere it runs at once. The returned function, and any passed to `onCleanup`, run before the next run and on removal. An effect that keeps triggering itself is stopped and reported: see [endless updates](#endless-updates). To use a stream library, subscribe in an effect and return the unsubscribe function.

## Templates

| Syntax | Meaning |
| --- | --- |
| `<p>${value}</p>` | Text, or a view |
| `title=${value}` or `class="tab ${extra}"` | Attribute |
| `?hidden=${condition}` | Boolean attribute, by truthiness |
| `.checked=${value}` | DOM property |
| `@click=${handler}` | Event listener; receives the native event |
| `bind:value=${binding}` | Two-way binding |
| `ref=${(element) => …}` | Called once with the element, before it is in the page |

| Value | As content | As an attribute |
| --- | --- | --- |
| `null`, `undefined` | Nothing | Attribute removed |
| `false` | Nothing | Attribute removed, but `"false"` for `aria-*` and `data-*` |
| `true` | Nothing | Present and empty, but `"true"` for `aria-*` and `data-*` |
| `""` | Nothing | Present and empty |
| Numbers, including `0` | Text | Text |

Inside a mixed attribute such as `class="tab ${isOpen && "open"}"`, `null`, `undefined` and `false` add nothing.

**Safety.** Values are never parsed as HTML, so text from users and servers is inert. URLs that can run code, such as `javascript:`, are removed from `href`, `src` and similar attributes and reported. These places are rejected with an explanation: `on…` attributes, `innerHTML`, `srcdoc`, and values in element names, comments, `<script>`, `<style>` or `<textarea>`. There is no raw HTML binding. If you must insert trusted HTML, do it yourself through `ref`, and you own the risk. A DOM `Node` can be rendered directly, which is how to place a third-party widget.

Line breaks and indentation at the start and end of a template are removed. Everything else is kept as written.

### Conditions and lists

```ts
import { component, each, html, state, when } from "axiomjs";

const People = component(() => {
  const data = state({ user: null as { name: string } | null, people: [{ id: "1", name: "Ada" }] });
  return () => html`
    ${when(data.user, (user) => html`<p>Hello, ${user.name}</p>`, () => html`<p>Please sign in.</p>`)}
    <ul>
      ${each(data.people, (person) => person.id, (person, index) => html`<li>${index + 1}. ${person.name}</li>`)}
    </ul>
  `;
});
```

`when` passes the truthy value on, with its type narrowed. A conditional expression works as well.

`each` needs a key that identifies the item, so not the index. When the list changes, entries keep their DOM, state and focus. A duplicate key is reported and the previous list stays. A changed item updates only its own entry.

**Performance.** There is nothing to memoize. A change runs the render functions that read it and then touches only the DOM values that differ. If a component with a very long list also shows something that changes constantly, move one of them into its own component.

### Form controls

```ts
import { bind, component, html, state, store } from "axiomjs";

const settings = store({
  state: { theme: "light" },
  actions: {
    setTheme(draft, theme: string) {
      draft.theme = theme;
    },
  },
});

const Preferences = component(() => {
  const user = state({ name: "", age: null as number | null, active: true, size: "s" });
  return () => html`
    <input aria-label="Name" bind:value=${bind(user, "name")}>
    <input aria-label="Age" type="number" bind:value=${bind(user, "age")}>
    <label><input type="checkbox" bind:checked=${bind(user, "active")}> Active</label>
    <label><input type="radio" name="size" value="s" bind:group=${bind(user, "size")}> Small</label>
    <label><input type="radio" name="size" value="m" bind:group=${bind(user, "size")}> Medium</label>
    <select aria-label="Theme" bind:value=${bind(() => settings.theme, settings.setTheme)}>
      <option>light</option>
      <option>dark</option>
    </select>
  `;
});
```

- `bind(object, key)` connects local state. `bind(get, set)` connects anything else; use it to turn edits of store state into actions.
- `bind:value` gives a string (for `type="date"`, `YYYY-MM-DD` or `""`), an array of strings for `<select multiple>`, and for `number` and `range` inputs a number, or `null` when empty or incomplete.
- If `set` rejects or adjusts a change, the control shows the actual state again.
- The caret is preserved, and nothing is written to a control during text composition (IME).

## Shared state

```ts
import { computed, observe, snapshot, store } from "axiomjs";

type Line = { id: string; quantity: number };

export const cart = store({
  name: "cart",
  state: { lines: [] as Line[] },
  actions: {
    add(draft, id: string) {
      const line = draft.lines.find((line) => line.id === id);
      if (line) line.quantity++;
      else draft.lines.push({ id, quantity: 1 });
    },
    clear(draft) {
      draft.lines = [];
    },
  },
  check(next) {
    if (next.lines.length > 100) throw new Error("The cart is full");
  },
});

export const count = computed(() => cart.lines.reduce((sum, line) => sum + line.quantity, 0));

cart.add("p1");
const before = snapshot(cart);
const stop = observe(cart, ({ action, args, outcome }) => console.debug(action, args, outcome));
cart.clear();
stop();
console.log(before.lines.length, cart.lines.length); // 1 0
```

- Read state and call actions on the store itself. Reading is reactive everywhere.
- **Only actions change state.** Committed state is frozen, at every depth. An action edits a draft and everyone sees the complete result at once. If it throws, nothing changes, and the caller gets an error naming the store and the action.
- **Actions are synchronous and have no side effects**: they cannot be `async`, call other actions or change other state. Do asynchronous work outside and call actions with the results. Pass in IDs, dates and random values as arguments, so that actions can be replayed. Arguments may be optional, as in any function.
- Store data is plain objects, arrays and primitive values. Anything else is rejected. Declare every top-level property in the initial state.
- Every call of `store` creates an independent instance. For one per application or test, write `const createCart = () => store({ … })` and pass the result as a component input.
- `observe` sees every action, including failed ones, after it has finished. The optional `check` can reject a result before it is committed.
- An action can be used directly as an event handler, as in `@click=${cart.clear}`; the event is not passed on.

### Saving state

```ts
import { persist, store } from "axiomjs";

const todos = store({
  state: { tasks: [] as string[], draft: "" },
  actions: {
    add(state, task: string) {
      state.tasks.push(task);
    },
  },
});

const saved = persist(todos, {
  key: "my-app-todos",
  include: ["tasks"],
  version: 2,
  migrate: (old, version) => (version === 1 ? { tasks: (old as { items: string[] }).items } : undefined),
  validate: (state: { tasks: unknown[] }) => state.tasks.every((task) => typeof task === "string"),
});
console.log(saved.status); // "restored", "empty", "incompatible", "corrupt" or "unavailable"
```

Nothing is saved unless you call `persist`, and then only the listed properties, as JSON in `localStorage` or the given `storage`. Data that is corrupt, has another version without a migration, or has a listed property missing or of another top-level type is ignored, and the store keeps its initial state. Only the top level is compared, and `null` is accepted for any property: pass `validate` to check the contents of lists and objects. JSON cannot represent `undefined`, `NaN` or `bigint`. Do not save secrets.

## Routing

```ts
import { component, createRouter, html, mount, type RouteProps } from "axiomjs";

const session = { canEdit: false };
const Layout = component((props: RouteProps) => () => html`<nav><a href="/users">Users</a></nav><main>${props.outlet}</main>`);
const Users = component((props: RouteProps) => () => html`<h1>Users ${props.query.q}</h1>`);
const User = component((props: RouteProps<"/users/:id">) => () => html`<h1>User ${props.params.id}</h1>`);
const Page = component(() => () => html`<h1>Not found</h1>`);

const router = createRouter({
  routes: [
    { path: "/", redirect: "/users" },
    {
      path: "/users",
      component: Layout,
      children: [
        { path: "", component: Users },
        { path: ":id", component: User, guard: () => session.canEdit || { redirect: "/sign-in" } },
      ],
    },
    { path: "/sign-in", component: Page },
    { path: "*", component: Page },
  ],
});

mount(router.outlet(), document.querySelector("#app"));
await router.navigate("/users?q=ada", { replace: true });
```

- **Matching** does not depend on order: fixed segments win over `:parameters`, which win over `*`. Two routes for the same URLs are an error. Parameters are decoded.
- **Routed components** receive `params`, `query` and, for layouts, `outlet`. A layout stays mounted while its children change. When only a parameter changes, the component stays too and its inputs update, so a `resource` that read the parameter reloads.
- **Links** are ordinary `<a href>` elements. The router handles plain clicks on URLs that match a route. New tabs, downloads, other sites and unknown files are left to the browser.
- **Reading the location:** `router.path`, `router.params`, `router.query` and `router.pending` are reactive. For a current link, write `aria-current=${router.path === "/users" ? "page" : null}`.
- `navigate` takes a path or a `"?query"`, and resolves to whether it was opened. With `replace`, no history entry is added.
- **Guards** return `true`, `false` or `{ redirect }`, or a promise of one. The view changes only after all guards agree, and so does the URL, except that on back, forward, a jump within the page and the first load the browser has already changed it; if a guard then denies the step, the router restores it. A late answer for an abandoned navigation is ignored. `false` keeps the current page; if it was the first page, the not-found route (`*`) is shown, or nothing if there is none. A guard that throws counts as `false` and is reported. Guards guide the user. **They do not protect data; the server must.**
- The router follows the address bar while an outlet is mounted. Opening a new path scrolls to the top, or to the `#anchor`.
- **Accessibility:** after navigation, move focus to the new content and update the title. `examples/product-catalog/src/App.ts` shows a short way.

**Hosting.** Routes are real paths, so a static host must answer unknown paths with `index.html`. Vite's dev and preview servers do. Elsewhere: `try_files $uri /index.html;` in nginx, or a rewrite of `/*` to `/index.html`. Under a subfolder, pass `base: "/shop"`, write links as `href=${router.href("/cart")}`, and build with the same base.

## Forms

```ts
import { component, form, FormError, html, HttpError, when } from "axiomjs";

declare function saveProfile(values: { name: string; email: string }, signal: AbortSignal): Promise<void>;

const ProfileForm = component(() => {
  const profile = form({
    initial: { name: "", email: "" },
    validate: (values) => ({
      name: values.name.trim() ? undefined : "Name is required",
      email: /^\S+@\S+\.\S+$/.test(values.email) ? undefined : "Enter an email address",
    }),
    async submit(values, { signal }) {
      try {
        await saveProfile(values, signal);
      } catch (error) {
        if (error instanceof HttpError && error.status === 400) throw new FormError({ email: "This address is taken" });
        throw error;
      }
    },
  });

  return () => html`
    <form @submit=${profile.submit} novalidate>
      <label for="name">Name</label>
      <input id="name" aria-describedby="name-error" bind:value=${profile.field("name")}>
      <p id="name-error">${profile.errors.name}</p>

      <label for="email">Email</label>
      <input id="email" type="email" aria-describedby="email-error" bind:value=${profile.field("email")}>
      <p id="email-error">${profile.errors.email}</p>

      ${when(profile.error, () => html`<p role="alert">Saving failed. Try again.</p>`)}
      <button disabled=${profile.submitting}>Save</button>
      <button type="button" @click=${profile.reset}>Reset</button>
    </form>
  `;
});
```

- `field(name)` is a binding that also records `touched` and maintains `aria-invalid`. Connect the message with `aria-describedby`, as above.
- **Values** are ordinary local state, so `bind(profile.values.address, "city")` works for nested ones. `errors` is keyed by top-level field, plus `form`.
- **When messages appear:** by default after the user leaves a field, and for all fields after a submission attempt; then they follow each change. Set `validateOn` to `"input"` or `"submit"` to change that. `valid` ignores this and tells whether there is any known problem.
- **Submitting** an invalid form calls nothing and focuses the first invalid field. While `submitting`, further attempts are ignored. Then either `submitted` is true, `errors` holds the messages of a `FormError`, or `error` holds any other failure. Values are kept for another try.
- **Server-side checks** such as "is this name free" go in `check(values, { signal })`. It runs when a changed field is left and before submitting, once `validate` passes. Results for older values are ignored.
- `reset()` restores the initial values and clears everything else. `reset(values)` sets new initial values, for example after saving.
- Removal aborts `signal` and ignores the outcome. That does not undo what the server has already done.
- Validation in the browser helps the user. The server must validate again.

## Data loading

```ts
import { component, createHttp, each, html, HttpError, resource, when } from "axiomjs";

type Product = { id: string; name: string };
const http = createHttp({ base: "/api" });

const Products = component((props: { search: string }) => {
  const products = resource(({ signal }) => http.get<Product[]>("/products", { query: { q: props.search }, signal }), { debounce: 250 });

  return () => html`
    ${when(products.pending, () => html`<p role="status">Loading…</p>`)}
    ${when(products.error, (error) => html`
      <p role="alert">${error instanceof HttpError && error.status === 403 ? "Not allowed." : "Could not load products."}</p>
      <button @click=${products.reload}>Retry</button>
    `)}
    ${when(products.data, (list) => html`
      <ul>${each(list, (product) => product.id, (product) => html`<li>${product.name}</li>`)}</ul>
      ${when(!list.length, () => html`<p>No products.</p>`)}
    `)}
  `;
});
```

`resource` works with any promise, including plain `fetch`. It loads at once, and again when a reactive value changes that the function read **before its first `await`**.

| Moment | `pending` | `data` | `error` |
| --- | --- | --- | --- |
| First load | `true` | `undefined` | `undefined` |
| Success | `false` | The result | `undefined` |
| Reloading, or waiting for `debounce` | `true` | The previous result | `undefined` |
| Failure | `false` | `undefined` | The error |
| After `cancel()` | `false` | The previous result | `undefined` |

Only the latest load counts: starting another, or removing the component, aborts `signal` and ignores the old result. `debounce` delays reloads caused by changed inputs, not the first load or `reload()`. Treat `data` as read-only. For shared data, call store actions with the result, as `examples/admin-dashboard/src/users.ts` does.

`createHttp` wraps `fetch` with `get`, `post`, `put`, `patch` and `delete`.

- A plain object or array as the body is sent as JSON. A response is read as JSON, or as set by `as`: `"text"`, `"blob"` or `"response"`. An empty body, such as with status 204, gives `undefined`.
- The type in `get<T>` is a promise by you, not a check. Pass `parse` to validate the payload.
- Failures are `HttpError` with `kind`: `"network"`, `"status"` (see `status`, and `data` for the body) or `"decode"`. The message and the enumerable properties leave out the query string, headers and bodies. Cancellation is the platform's `AbortError` instead.
- **Requests are never repeated automatically.** Offer a retry that calls `reload()` or submits again.
- `headers`, `onRequest`, `onResponse` and `onError` apply to every request of a client. Replace `fetch` in tests.
- Code and tokens in a browser are visible to its user. Prefer `HttpOnly` cookies to tokens kept by scripts.

## Diagnostics

Errors name the operation that failed and keep the original as `cause`. They go to the `onError` option of `mount`, or else to the browser's global `error` event and console. An error thrown by `onError` itself goes there too. One failing component, effect or handler does not stop the others; a view that fails to render keeps the previous DOM and is tried again on the next change. If something outside the framework removed elements of a list, the list may miss items until they are replaced. Guards, observers and `persist` report globally.

### Endless updates

Changes can cause further changes without end: an effect that writes what it reads, a child whose setup changes its parent, an `onError` that causes the next error. Each application, meaning one `mount` or one effect outside a component, is stopped when one chain of changes has gone through it 1,000 times, or when that chain keeps producing more work in every round. The error is reported once to its `onError`. During a long update the browser gets a turn about every 200 rounds.

- Nothing is lost. The work that was left waits, and continues at the next change from outside that reaches the application, meaning a change of something it has read. Until then its page may be out of date. If the cause is still there, it is stopped and reported again.
- Other applications continue, also when they read what the stopped one changes. Known exceptions: if an application keeps producing more work, those it mounted during an update are stopped with it, such as a fallback mounted by `onError`; a stopped application can miss a change from a long update that began before the stop, until the next change; and a loop through about five or more applications can stop one that only follows it. See the [report](../SCHEDULER-REDESIGN-REPORT.md#remaining-defects).
- Loops across separate updates, such as an effect that changes its own state after a promise or through a `resource`, are not stopped, as each step looks like an ordinary change. The browser keeps getting its turn, so the page still responds.
- Ending a loop can take time, up to about 10 seconds in the extreme cases measured, such as one that recreates 10,000 rows in every round. The browser gets its turns meanwhile, but a single round can block it for a second or more.
- The framework cannot interrupt your own code. A `while (true)`, very slow functions called again and again, or promises that keep calling `mount` or each other can still block the page.

To find out what happened, and why:

```ts
import { mount, type Component } from "axiomjs";
import { createHistory, inspect } from "axiomjs/devtools";
import { cart } from "./cart";

declare const App: Component;
const host = document.querySelector("#app")!;

// 1. What changed? Records up to `limit` actions of a store.
const history = createHistory(cart, { limit: 100, redact: ["token", "setPassword"] });

// 2. What is mounted, and what did each change update? Start before mounting.
const inspector = inspect();
mount(App, host);

console.table(history.entries); // id, action, args, outcome, before, after
console.log(inspector.tree(host)); // components with their inputs and local state
console.log(inspector.updates); // "change" and "render" events, by name only

// 3. Go back, or repeat the actions in an isolated copy of the store.
history.restore(history.entries[0]!.id, "before");
console.log(history.replay((entry) => entry.action !== "clear"));
```

- Nothing is recorded or sent anywhere unless you ask for it. `redact` hides properties by name at any depth, and all arguments of an action by its name. Redacted values stay in memory for `restore`, but never appear in `entries`. Error messages are shown as thrown.
- `restore` and `replay` only compute state. They do not repeat requests or call observers of the original store, though the application's own effects still react to restored state as to any other change. Entries whose arguments were not plain data have `replayable: false`, and `replay` refuses them.
- `history.entries` is reactive, so it can be shown in a component: see `examples/kit/src/devtools.ts`.
- Call `stop()` on either when done. Load diagnostics with a dynamic `import()`, as the examples do, to leave them out of the production bundle.

## Testing

```ts
import { expect, it } from "vitest";
import { component, html, mount, settled, state, store } from "axiomjs";

it("counts without a browser", () => {
  const counter = store({
    state: { n: 0 },
    actions: {
      up(draft) {
        draft.n++;
      },
    },
  });
  counter.up();
  expect(counter.n).toBe(1);
});

it("updates the page", async () => {
  const s = state({ n: 1 });
  const host = document.createElement("div");
  const unmount = mount(component(() => () => html`<p>${s.n}</p>`), host);
  s.n++;
  await settled();
  expect(host.textContent).toBe("2");
  unmount();
});
```

State, stores, forms, resources and `createHttp` run in Node.js. Components and the router need a browser; `vitest.config.ts` shows a setup with real ones.

## Limits

- Modern browsers only. There is no server rendering.
- Dynamic **children** inside `<svg>` (`each` or nested `html` there) are not supported, because the browser parses nested templates as HTML. Dynamic attributes in a static SVG work.
- Pages that enforce Trusted Types need to allow the framework to set `innerHTML` on its template elements. Only the static parts of templates go there.
- A native `<button type="reset">` changes controls without telling the application. Use `form.reset`.
