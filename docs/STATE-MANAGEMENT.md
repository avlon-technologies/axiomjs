# State management

[Product requirements](PRODUCT-REQUIREMENTS.md) · P04

## Outcome

Shared application state is a first-class Redux-inspired capability. Developers can reason from an interaction to a named action, a committed state transition, and its UI consequences without separate action-type constants, reducer registration or manual subscriptions.

## Example

```ts
import { store, computed, component, html } from "axiomjs";

const cart = store({
  state: { items: [] as { id: string; quantity: number }[] },
  actions: {
    add(draft, id: string) {
      const item = draft.items.find(x => x.id === id);
      if (item) item.quantity++;
      else draft.items.push({ id, quantity: 1 });
    },
    clear(draft) {
      draft.items = [];
    }
  }
});

const count = computed(() =>
  cart.items.reduce((sum, item) => sum + item.quantity, 0)
);

const CartBadge = component(() => () => html`
  <span>${count.value} items</span>
  <button @click=${() => cart.add("p1")}>Add</button>
  <button @click=${() => cart.clear()}>Clear</button>
`);
```

The draft syntax is illustrative: observable committed state must not be mutated outside actions.

## Behavioral requirements

### State and transitions

- A store declares typed initial state and named actions with typed arguments. Read-only committed state is reactive; reject or clearly prevent unauthorized changes, including nested mutation.
- Actions define synchronous state transitions. Observers see one coherent committed result for a successful action, not intermediate draft mutations. Failed actions leave committed state unchanged and expose the failure.
- Historical snapshots stay unchanged after later transitions. State transition logic can be tested independently of the DOM.
- Multiple store instances can be created independently; shared scope is explicit, not a mandatory global singleton. Store composition and cross-store reads should be straightforward; atomic multi-store transactions are not required initially.
- Computed selectors derive values without modifying state. UI subscribes through the same reactive concepts as local state.

### Side effects and history

- Separate network requests and other external effects from deterministic state transitions. Async workflows dispatch named actions for loading, success, failure and cancellation as needed.
- Action observation exposes a name, relevant argument summary, outcome and state change or snapshots. It must be possible to configure redaction; secrets and personal data must not be logged by default to external systems.
- Middleware/observation extension points can trace or validate actions without letting an observer silently mutate committed state.
- History, snapshots, replay and restoration should be bounded and opt-in where recording sensitive state or large histories is involved. Replay of deterministic transitions must never repeat external effects. Non-replayable actions or unsupported state/payload types must be identified.
- Persistence is explicit per application/store, with a documented serialization boundary, schema/version handling and safe failure behavior. Never imply all runtime objects can serialize.

## Acceptance scenarios

| Scenario | Observable result |
| --- | --- |
| Add item twice | One item, quantity 2; each named action visible in history. |
| Two components read the same cart | Both reflect the committed quantity with no manual subscription. |
| Mutate a nested committed item directly | Mutation prevented; no unauthorized committed state change. |
| Action throws after editing its draft | Previous snapshot unchanged, no partial commit. |
| Inspect an older snapshot after new action | Old value remains stable. |
| Two isolated instances | Action on one has no effect on the other. |
| Replay selected actions in an isolated store | Expected final state; no external network calls. |
| Restore persisted compatible state | State and dependent UI restored; incompatible/corrupt payload handled safely. |

## Non-goals

Forcing local UI state into a global store; compatibility with Redux APIs/devtools; prescribing an immutable-data implementation; implicit persistence of sensitive data; automatic replay of arbitrary asynchronous code.
