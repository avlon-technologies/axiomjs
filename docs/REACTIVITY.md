# Reactivity

[Product requirements](PRODUCT-REQUIREMENTS.md) · P03

## Outcome

A developer changes reactive state, and all dependent views and derived values become consistent automatically. Unrelated elements should not receive needless updates.

## Example

```ts
import { state, computed, effect, component, html } from "axiomjs";

const CartSummary = component(() => {
  const item = state({ quantity: 2, unitPrice: 15 });
  const total = computed(() => item.quantity * item.unitPrice);

  effect(() => {
    document.title = "Total: " + total.value;
    return () => { document.title = "Shop"; };
  });

  return () => html`
    <p>Total: ${total.value}</p>
    <button @click=${() => item.quantity++}>Add one</button>
  `;
});
```

## Behavioral requirements

- Track reactive reads automatically during render, computation and effect execution; do not require user-supplied dependency arrays.
- Ordinary local state values, nested object properties and collection operations used in the reference apps are reactive. Document supported state types and unsupported objects, rather than silently failing.
- Derived values remain consistent with source state, are read-only, and may depend on other derived values. Changing a branch replaces its active dependencies.
- No-op assignments should not cause needless downstream DOM changes. Group logically related synchronous changes to avoid intermediate inconsistent UI; publish the actual scheduling/flush guarantee and test it.
- Effects may subscribe to reactive values, register cleanup, and release previous resources before re-execution or disposal. Computations should be side-effect free.
- Detect or clearly bound reactive cycles, rather than hanging the browser.
- Disposal detaches reactive dependencies and prevents removed components from continuing to render or perform component-scoped side effects.
- Keep local state and shared-store reactivity coherent: a store action updates dependent local views and derived values without a second subscription API.
- Errors from user computations or effects must be diagnosable without corrupting independent reactive branches.

## Acceptance scenarios

- Change quantity from 2 to 3; total becomes 45 and unrelated input focus is retained.
- Change both quantity and price in one action; observers do not see a mixed committed state at the documented update boundary.
- Switch a computed expression from source A to source B; further A changes no longer trigger the computation.
- Mount a component with an effect; change a dependency and verify prior cleanup; unmount and verify later changes do not run the effect.
- Change a nested property and insert/remove a list entry; bindings update.
- Demonstrate useful cycle diagnostics and a way to await settled updates in tests.

## Non-goals

Manual dependency graphs, mandatory immutable local state, user-managed DOM subscriptions, or a prescribed internal scheduling/data structure.
