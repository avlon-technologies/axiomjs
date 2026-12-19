# Components

[Product requirements](PRODUCT-REQUIREMENTS.md) · P02

## Outcome

Developers express an application as reusable UI units with typed inputs, local state and explicit outputs. Components must be independently reusable and their ownership and lifetime predictable.

## Example

```ts
import { component, html, state } from "axiomjs";

type Props = { label: string; onChange: (value: number) => void };

export const Counter = component((props: Props) => {
  const count = state({ value: 0 });
  return () => html`
    <label>${props.label}: ${count.value}</label>
    <button @click=${() => {
      count.value++;
      props.onChange(count.value);
    }}>Increment</button>
  `;
});

const App = component(() => () => html`
  ${Counter({ label: "First", onChange: console.log })}
  ${Counter({ label: "Second", onChange: console.log })}
`);
```

## Behavioral requirements

- Each mounted component instance owns independent local state. Setup executes once per instance, not on every reactive update.
- Inputs are typed, read-only to the receiving component, and reactive when the parent replaces their values. Child-to-parent communication uses explicit callbacks or events.
- Compose children, including passed content, and nested structures without manual DOM insertion.
- A component may render zero, one or multiple native nodes; no unnecessary wrapper is required for ordinary composition.
- Preserve mounted identity and local state while the same logical component persists; keyed list reconciliation may identify repeated instances.
- Conditional removal disposes its child; remount creates a fresh instance unless state is deliberately managed outside it.
- Support post-mount operations that need DOM access and registered cleanup for listeners, effects and resources.
- Errors during setup, update or cleanup are diagnosable. Failed updates must not destroy unrelated application state or leak listeners.
- Style with CSS and use native attributes and accessible semantics.

## Acceptance scenarios

- Mount two counters; increment first; second stays zero.
- Update a parent's input; child label changes while its local counter remains.
- Invoke a child callback and observe the expected payload exactly once.
- Remove and remount a child; cleanup runs once and local state restarts.
- Reorder keyed child components; local state follows keys.
- Mount two independent roots and unmount one; the other remains functional.

## Non-goals

Mandatory class inheritance, template files, global registration, decorators or virtual DOM. The framework is not a visual component library.
