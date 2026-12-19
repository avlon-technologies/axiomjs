# Design principles

[Vision](../VISION.md) | [Product requirements](PRODUCT-REQUIREMENTS.md)

These principles constrain outcomes and trade-offs, not the internal software design.

| Principle | Expected outcome | Evidence |
| --- | --- | --- |
| Simplicity | Common tasks have one discoverable, concise path. | Reference apps and API documentation. |
| Compactness | The core stays small; optional capabilities do not burden simple apps. | Reproducible production size report. |
| Composition | Small, reusable components and modules cooperate without hidden state coupling. | Independent components and optional imports. |
| Predictability | State, action, effect, and UI update behavior can be explained. | Transition tests and diagnostics. |
| Web standards | Native HTML, events, CSS, navigation and ordinary TS/JS tooling work. | Browser tests; no mandatory custom compiler. |
| Safety | Dynamic values are inert unless deliberately used through a clearly documented safe mechanism. | Injection, lifecycle and error tests. |
| Accessibility | Native controls retain semantics, keyboard behavior and focus; developers can label and style them. | Keyboard and accessibility checks. |
| AI-friendliness | APIs are typed, discoverable, consistent, and documented close to usage. | Reference examples, actionable errors, reproducible tests. |

## Quality targets

- Core: less than 10,000 bytes minified and gzip-compressed, for a reproducible production bundle containing the public rendering, component and local-reactivity capabilities. Report what entry point, exports, tool versions and compression options were measured. Store and other optional modules must be measured separately; also report the actual complete initial product size.
- Zero third-party core runtime dependencies, including transitive runtime dependencies. Build and test dependencies are allowed; optional modules disclose their dependencies.
- No mandatory Axiom-specific source compilation. Standard TypeScript transpilation/bundling is allowed.
- A reactive update does not replace unaffected DOM nodes; preserve interactive element identity, selection and focus when their logical identity is unchanged.
- Lifecycle teardown releases framework-owned listeners, effects, subscriptions and resources. Asynchronous work must be cancellable or ignored when stale.
- Exceptions produce useful context without leaking application secrets or silently corrupting state.
- No runtime feature should require remote telemetry.

## Trade-offs

Correctness, safety, accessibility and predictable behavior take precedence over size or convenience. If a target cannot be met, preserve the result and measurements, explain the gap and seek a decision; do not omit functionality just to improve the measurement.

Avoid global mutable singletons as a requirement for ordinary usage. Multiple independent applications and tests must be possible. Default conventions should help, not force a particular folder layout, backend, styling stack or deployment provider.

## Non-goals

No compatibility layer for other frameworks, mandatory code generation, custom programming language, premature optimization, or claims of superiority without comparative evidence.
