# Reference application: Counter

[Use cases](../USE-CASES.md) · UC01 · Foundation

## User outcome

A page contains two independent counters initialized to zero. The user can increment, decrement or reset each counter and see the doubled value immediately. No global application store is needed.

## Illustrative developer experience

```ts
import { component, state, computed, html } from "axiomjs";

const Counter = component((props: { label: string }) => {
  const count = state({ value: 0 });
  const doubled = computed(() => count.value * 2);

  return () => html`
    <section>
      <h2>${props.label}: ${count.value}</h2>
      <p>Double: ${doubled.value}</p>
      <button @click=${() => count.value++}>Increment</button>
      <button @click=${() => count.value--}>Decrement</button>
      <button @click=${() => { count.value = 0; }}>Reset</button>
    </section>
  `;
});

export default component(() => () => html`
  ${Counter({ label: "A" })}
  ${Counter({ label: "B" })}
`);
```

## Acceptance

1. Mount app: both counts and doubles are 0.
2. Increment A twice: A=2, double=4; B=0.
3. Decrement B: B=-1, double=-2; A remains 2.
4. Reset A: A=0; B stays -1.
5. Keyboard focus on an increment button remains after a click/keyboard activation.
6. Unmount app: no owned event handlers or reactive subscriptions remain; remount restores initial state.
7. A production build of core-only usage provides the documented core size baseline.

No network, routing, global state library or form library required.
