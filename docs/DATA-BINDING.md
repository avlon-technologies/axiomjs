# Data binding

[Product requirements](PRODUCT-REQUIREMENTS.md) · P05

## Outcome

Developers connect reactive data to native DOM properties, text, element attributes, visibility, lists and events without manipulating the DOM manually. Binding semantics should be consistent and easy to explain.

## Example

```ts
import { component, state, html, when, each, bind } from "axiomjs";

const Profile = component(() => {
  const user = state({
    name: "",
    active: true,
    roles: [{ id: "1", name: "Editor" }]
  });

  return () => html`
    <label for="name">Name</label>
    <input id="name" bind:value=${bind(user, "name")} />
    <h1>Hello, ${user.name}</h1>
    <label><input type="checkbox" bind:checked=${bind(user, "active")} /> Active</label>
    ${when(user.active, () => html`<p>Account is active</p>`)}
    <ul>${each(user.roles, role => role.id, role => html`
      <li>${role.name}</li>
    `)} </ul>
  `;
});
```

The illustrative bind(object, key) helper denotes a writable reactive reference rather than a copied primitive value. Equivalent typed APIs may be chosen without requiring a custom compiler.

## Requirements

- One-way text and attribute/property bindings update when their dependencies change. Distinguish DOM properties, string attributes and boolean attributes; false must not accidentally enable a boolean attribute.
- Dynamic text is escaped or inserted as inert text. Dynamic attributes/properties must not create executable script, event-handler strings or dangerous navigation URLs through unsafe interpolation. Restrict unsupported contexts; any raw HTML escape hatch must be explicit, narrowly scoped and documented.
- Event bindings accept functions, preserve native event information and remove listeners on replacement/disposal. Repeated updates do not multiply handlers.
- Two-way bindings cover ordinary text inputs, textareas, checkboxes, selects and radio groups. User edits update writable local state; programmatic writes update the control. Preserve keyboard input, selection/focus, and composition (IME) behavior.
- Shared store state remains read-only; editing a control must dispatch an action via an explicit adapter/callback, or edit local draft state until submission. Binding must not bypass the store action boundary.
- Conditional rendering inserts/removes and disposes branches predictably.
- Keyed lists insert, remove, update and reorder while preserving stable item identity. Duplicate keys produce a meaningful diagnostic; index-based identity must not be silently applied to a keyed list.
- Support common dynamic class, style, disabled and ARIA attributes through safe, documented mechanisms.
- Null/undefined, false and empty strings have documented, consistent rendering semantics.

## Acceptance scenarios

- Enter a name and see the greeting update; an application reset updates both greeting and input.
- Change checkbox state from code and by click; both pathways agree.
- Reorder list A/B/C to C/A/B; A's focused input remains associated with A.
- Toggle conditional UI repeatedly; disposed listeners do not fire.
- Render strings containing HTML tags, attribute quotes and script-like content; no code executes. Attempt hostile URL binding and verify safe handling.
- Edit a form bound to a store through explicit actions and verify history records the change.
- Type using an IME; intermediate composition is not disrupted by redundant framework writes.

## Non-goals

Implicit global data synchronization, arbitrary executable template strings, direct mutation of committed store state, or reliance on a framework-specific compiler.
