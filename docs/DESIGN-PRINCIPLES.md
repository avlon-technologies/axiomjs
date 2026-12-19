# Design principles

[Vision](../VISION.md) | [Product requirements](PRODUCT-REQUIREMENTS.md)

> Less framework. More application.

AxiomJS is a complete frontend toolkit that is small enough to understand, fast without tuning, and easy to use without ceremony.

These principles guide every design choice. They constrain outcomes and trade-offs, not the internal software design.

## What makes AxiomJS different

- **Complete, but compact.** State, routing, forms and HTTP come from one coherent toolkit. An application ships only the parts it imports.
- **Fast by design, not by tuning.** A state change updates the DOM that depends on it. Developers do not memoize, list dependencies or manage re-renders to get good performance.
- **Small in memory, not just on the wire.** Runtime bookkeeping is a cost users pay on every device, so it has a budget like file size does.
- **Just TypeScript and the web platform.** No mandatory compiler, no new language, and no wrapper around something the browser already does well.
- **Readable from click to pixel.** Anyone can trace an interaction to a state change to a DOM update, whether they are a person or a coding agent.

## Principles

### 1. Simple to use comes first

The common case should be short and obvious. Offer one good way to do each common task, and let complexity appear only when the application needs it.

**In practice:** write the application code before designing the API. If an example needs a paragraph of explanation, redesign the API.

### 2. Every byte earns its place

Small size is a feature. Prefer the browser's own capability, then a small primitive, then a module. Adding to the core is the last resort.

**In practice:** every addition reports its compressed size. Anything that can live outside the core does.

### 3. Do only the work that changed

Update cost should follow the size of the change, not the size of the page or component. Leave unaffected DOM nodes alone.

**In practice:** rendering changes are benchmarked before they merge. A performance claim without a measurement is not a claim.

### 4. Keep the memory footprint small

Allocate little, retain less, and release everything on teardown. Avoid per-node and per-binding objects where a shared structure will do.

**In practice:** measure retained memory with large lists and repeated mount/unmount cycles. History and diagnostics cost nothing unless enabled.

### 5. Few concepts, composed well

A small set of primitives shares one reactive foundation. New features should combine existing concepts rather than introduce parallel ones.

**In practice:** a new public concept must remove more complexity from applications than it adds to the framework.

**One reactive model.** Streams are supported at the edges, not required at the center. AxiomJS does not depend on RxJS or expose streams as a core concept. Applications that need complex event streams can connect a stream library through `effect()`, with cleanup on disposal.

### 6. Explicit where it matters, quiet everywhere else

Shared state changes through named actions, and side effects are visible. Subscriptions, batching and cleanup happen automatically.

**In practice:** remove ceremony that carries no information. Keep the parts that explain why something changed.

### 7. Safe and accessible by default

The shortest way to write something must also be a safe way. Dynamic values are inert, native semantics and focus are preserved, and cleanup is reliable.

**In practice:** unsafe behavior requires an explicit, documented opt-in. Size and speed never justify removing a safeguard.

### 8. Clear to people and coding agents

Code should be understandable from the file in front of you: strong types, consistent names, deterministic behavior and errors that say what to fix.

**In practice:** no hidden registration, ordering rules or magic file locations.

## When principles conflict

Use this order. The higher item wins.

1. Correctness, safety and accessibility
2. Ease of use
3. Runtime speed and memory
4. File size
5. Breadth of features

A cost hidden inside the framework is better than one pushed onto every application, provided it stays within budget. If a design cannot meet both its usability goal and its budget, reduce its scope or record the conflict for a decision.

## Budgets

Targets, not claims about an existing implementation. Sizes are minified and gzip-compressed.

| Area | Target | Status |
| --- | --- | --- |
| Core size | Under 10,000 bytes, including rendering, components and local reactivity | Established |
| Core runtime dependencies | Zero third-party, including transitive | Established |
| Complete toolkit: core, store, router, forms and HTTP | Under 20,000 bytes | Proposed |
| Rendering speed | Within 1.25× of hand-written DOM code on a representative create, update, swap and remove workload | Proposed |
| Memory | Within 1.5× of hand-written DOM code with 1,000 interactive rows mounted | Proposed |
| Teardown | Repeated mount/unmount shows no continuing growth in retained memory | Proposed |

Proposed values need validation against an early prototype. Once adopted, a regression past a budget blocks the change unless the team explicitly accepts it.

For size, report the entry point, exports, tool versions and compression options. Measure the store and other optional modules separately, and report the actual complete product size. For speed and memory, report the workload, browser and hardware.

## Quality requirements

- Zero third-party core runtime dependencies does not restrict build and test dependencies. Optional modules disclose their dependencies.
- No mandatory Axiom-specific source compilation. Standard TypeScript transpilation and bundling are allowed.
- A reactive update does not replace unaffected DOM nodes. Preserve element identity, selection and focus when logical identity is unchanged.
- Teardown releases framework-owned listeners, effects, subscriptions and resources. Asynchronous work must be cancellable or ignored when stale.
- Exceptions produce useful context without leaking application secrets or silently corrupting state.
- No runtime feature requires remote telemetry.
- Ordinary usage does not require global mutable singletons. Multiple independent applications and tests must be possible.
- Default conventions help without forcing a folder layout, backend, styling stack or deployment provider.

If a target cannot be met, preserve the result and measurements, explain the gap and seek a decision. Do not omit functionality just to improve a measurement.

## Checklist for a design choice

1. Does it make ordinary application code shorter or clearer?
2. Can the browser or an existing primitive already do it?
3. What does it cost in bytes, update time and retained memory?
4. Do applications that don't use it pay nothing?
5. Is the easiest way to use it also safe and accessible?
6. Can it be explained in a few sentences?

If the answers are weak, leave it out.

## Non-goals

No compatibility layer for other frameworks, mandatory code generation, custom programming language, speculative optimization without measurement, or claims of superiority without comparative evidence.
