# Acceptance criteria

[Vision](../VISION.md) | [Product requirements](PRODUCT-REQUIREMENTS.md) | [Use cases](USE-CASES.md)

This is the outcome-based review checklist, not a prescribed test implementation. Capability documents and reference examples supply additional scenarios; these criteria summarize key release gates rather than replacing those scenarios.

**Status:** all criteria are initially unverified. Mark Pass/Fail/Deferred/Not run with evidence and reason. A deferred requirement is not a pass. Foundation (F) gates must pass for the foundation; complete initial product (C) includes F plus C gates. Advanced (A) items require explicit disposition and may be deferred after the foundation; do not advertise them until verified.

| ID | Scope | Capability | Given / when / then acceptance outcome |
| --- | --- | --- | --- |
| AC01 | F | P01 Setup | Given a clean checkout, following documented install/run/test/build commands produces a working reference app without undocumented prerequisites. |
| AC02 | F | P01 Types | Invalid typed component inputs and action payloads produce useful compile-time errors; valid examples type-check. |
| AC03 | F | P02 Composition | Two mounted instances preserve independent local state, react to parent input changes and emit typed outputs. |
| AC04 | F | P02 Lifecycle | Remove a child or unmount a root; owned listeners, effects and subscriptions stop; independent roots still work. |
| AC05 | F | P03 Reactivity | Change local/nested state and dependency branches; rendered and derived values reflect current sources without manual subscriptions. |
| AC06 | F | P03 Consistency | Related synchronous updates settle consistently at the documented update boundary; cycles do not hang the browser. |
| AC07 | F | P04 Store | Named action updates shared state observed in two mounted views; unauthorized direct and nested mutations are prevented. |
| AC08 | F | P04 Atomicity | Throw during a transition: no partial committed mutation. A prior snapshot stays unchanged after later commits. |
| AC09 | F | P04 Isolation | Two separately created stores do not share state; pure actions can be verified without the browser. |
| AC10 | F | P05 Bindings | Text, boolean properties, events and writable input bindings update correctly from UI and state. Store binding honors explicit actions. |
| AC11 | F | P05 Identity | Insert, remove and reorder keyed list items; stable item DOM and local state follow keys, with input focus preserved where identity is unchanged. |
| AC12 | F | P05 Safety | Render hostile dynamic text/attribute/URL values and verify no script execution; unsafe/unsupported binding contexts are rejected or handled safely. |
| AC13 | F | P09 Diagnostics | Observe a named action and failure, inspect state, then unsubscribe; useful errors identify failing operations. |
| AC14 | F | P10 Compactness | Reproducible production core bundle is under 10,000 bytes minified/gzip; measure modules separately and report measurement details. |
| AC15 | F | P10 Dependencies | Core has zero third-party runtime dependencies (including transitives); no mandatory custom compiler. |
| AC16 | F | P10 Accessibility | Counter and todo flows work by keyboard; retained inputs preserve focus/selection and IME composition. |
| AC17 | F | UC01–02 | Counter and todo acceptance scenarios pass in browser integration tests; examples are runnable from documented instructions. |
| AC18 | C | P06 Routing | Direct/deep link, route params/query, history back/forward, nested navigation, guards and not-found produce correct UI and disposal. |
| AC19 | C | P07 Forms | Invalid submit blocked; valid submit succeeds; pending/failure/reset/touched/dirty behave predictably; late async validation ignored; keyboard usable. |
| AC20 | C | P08 Async | Success, empty, HTTP error, cancellation, invalid payload and no-content cases are handled; old responses cannot replace newer data; no duplicate write retries. |
| AC21 | C | P09 Tools | Documented diagnostic workflow exposes state/action outcomes, supports redaction and teardown; tool omission from production build verified. |
| AC22 | C | P10 Modularity | Optional modules absent when unused in a representative build; report complete app and per-module compressed costs. |
| AC23 | C | UC03–04 | Product catalogue and admin dashboard pass representative happy and failure flows, including guard limitations and mocked API interaction. |
| AC24 | C | UC05–08 | Cross-cutting isolation/accessibility/security scenarios pass, and a documented agent maintenance task succeeds or limitations are explicitly reported. |
| AC25 | A | P04/P09 Replay | Replay deterministic actions or restore a historical snapshot; correct state, no external side effects, bounded opt-in history and explicit unsupported cases. |
| AC26 | A | P04 Persistence | Explicitly persisted compatible state restores; corrupted/incompatible data handled safely; no automatic persistence of sensitive store state. |

## Evidence and review

- Unit tests for pure transitions, calculations, validations and edge cases.
- Real browser integration tests for native controls, events, focus, keyboard behavior, disposal, navigation, and representative applications.
- Reproducible production build and size/dependency evidence; identify entry point, included exports, tool versions, compression settings and all excluded modules.
- Actual commands, commit, test sums (passed/failed/skipped), supported browser/environment, known defects and unresolved criteria.
- Diagnostic and security tests using synthetic data; no live credentials or external service required.

Do not weaken a scenario merely because implementation fails. Fix the implementation or seek explicit scope/requirement disposition. After the agreed implementation is complete, recover the Continuum model and review the recovered architecture, bindings and conformance against these outcome documents. Test results remain the evidence of functional behavior; architecture recovery is not a substitute for testing.
