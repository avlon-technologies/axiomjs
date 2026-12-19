# Product requirements

[Vision](../VISION.md) | [Acceptance criteria](ACCEPTANCE-CRITERIA.md)

## Product outcome

AxiomJS lets a developer create a complete browser application using a small, coherent TypeScript-first toolkit. Developers should spend their time expressing application behavior, not coordinating framework internals or assembling common infrastructure.

Users of applications built with AxiomJS should experience responsive interactions, reliable navigation, accessible controls, and predictable error and loading states.

## Audience and scope

- Developers building interactive browser applications, from widgets to multi-page applications.
- Teams that value understandable application structure and predictable state transitions.
- AI coding agents that must understand, modify, and test an application without excessive implicit conventions.

Support modern standards-based browsers. Server rendering, native mobile rendering, legacy browser compatibility, and a component styling library are not initial requirements.

## Capability requirements

| ID | Outcome | Specification |
| --- | --- | --- |
| P01 | A developer can install, run, build, and test an application with minimal setup. | [Developer experience](DEVELOPER-EXPERIENCE.md) |
| P02 | UI behavior can be composed into reusable, independently mounted components. | [Components](COMPONENTS.md) |
| P03 | Local and derived state automatically drive targeted UI updates. | [Reactivity](REACTIVITY.md) |
| P04 | Shared state changes are explicit, observable, immutable after commit, and testable. | [State management](STATE-MANAGEMENT.md) |
| P05 | Data and events bind to native DOM elements without manual synchronization. | [Data binding](DATA-BINDING.md) |
| P06 | URLs identify application views and navigation cooperates with browser history. | [Routing](ROUTING.md) |
| P07 | Forms declare values, validation, and submission outcomes reliably. | [Forms](FORMS.md) |
| P08 | API-backed UI handles success, errors, loading, cancellation, and stale responses. | [HTTP and async](HTTP-AND-ASYNC.md) |
| P09 | Developers can inspect and explain state transitions and application behavior. | [Developer tools](DEVELOPER-TOOLS.md) |
| P10 | The framework is compact, modular, safe by default, accessible, and testable. | [Design principles](DESIGN-PRINCIPLES.md) |

## Delivery boundaries

**Foundation:** P01–P05 and P10 for the core; action history/inspection from P09 at a minimal usable level. Demonstrate the counter and todo use cases.

**Complete initial product:** all P01–P10, including routing, forms, HTTP, and useful diagnostics. Demonstrate all four reference applications. More advanced state tooling (time travel and persistence) has a defined outcome but may be delivered after the foundation; any deferred capability must be reported, not silently treated as complete.

The foundation milestone is not the whole product. A working counter alone does not establish readiness for broader use.

## Specification contract

The documents describe observable behavior and intended developer ergonomics. All code examples are illustrative design probes, not executable APIs yet. A final API may differ when justified, but must satisfy the documented outcomes and retain comparable simplicity. Keep examples consistent with the delivered API before declaring completion.

Do not infer undocumented implementation requirements from example syntax. Record genuine ambiguities and decisions rather than quietly changing product intent.

## Success

A clean-checkout developer can run the reference applications; each scenario can be verified against the [acceptance criteria](ACCEPTANCE-CRITERIA.md); bundle size and dependency claims are measured; limitations are explicit. The result is ready for Continuum recovery and review when the agreed delivery scope has met its criteria.
