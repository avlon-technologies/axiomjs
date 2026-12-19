# Developer tools

[Product requirements](PRODUCT-REQUIREMENTS.md) · P09

## Outcome

A developer can explain what changed, why the UI updated, and which actions caused a state transition. Errors should be actionable for humans and coding agents.

## Example workflow

A user clicks Add to cart twice. The developer inspects two named actions, their outcomes and the cart quantity change from 0 to 1 to 2. Selecting a previous snapshot reveals the previous state without performing a network request. An application-specific observer can subscribe to the action summary and unsubscribe independently.

```ts
// Illustrative diagnostic API; not a required syntax.
const unsubscribe = inspectActions(cart, entry => {
  console.debug(entry.name, entry.outcome);
});
// Release observer when its owner is disposed.
```

## Requirements

- Foundation: inspect current shared state and observe named action outcomes; report useful errors for invalid bindings, state mutations and reactive cycles.
- Complete initial product: provide a documented first-party diagnostic workflow for inspecting component/store state, identifying recent transitions and explaining relevant failures. A browser extension is optional, not required.
- Desired advanced tooling: bounded history, before/after state, selectable snapshots, deterministic replay and time-travel restoration. Historical state is isolated; no accidental replay of external effects.
- Observability is opt-in where recording payloads, snapshots or verbose traces is involved. Provide redaction/selection and avoid logging credentials or personal data automatically.
- Developer tooling is separable from production runtime; production builds need not ship inspection UI or verbose history support. Report bundle costs.
- All registered observers can be removed; diagnostics must not keep disposed components alive or alter state semantics.
- Failure messages should identify the failing operation and offer meaningful context without exposing secrets.

## Acceptance scenarios

- Increment a counter and see a named action with the expected outcome.
- Action failure produces a useful diagnostic and prior committed state is intact.
- Unsubscribe a diagnostic observer; subsequent actions are not received.
- Configure redaction; sensitive payload fields do not appear in diagnostic output.
- Restore or replay an earlier deterministic state, when supported; no external requests occur.
- Build an app with inspection disabled; inspection-only features are absent from the measured production bundle.

## Non-goals

A clone of existing devtools, hosted telemetry service, secret collection, guaranteed replay of arbitrary JS side effects, or a mandatory browser extension.
