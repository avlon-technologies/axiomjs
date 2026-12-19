# AxiomJS — Vision

> Less framework. More application.

## Purpose

AxiomJS is a compact, developer-friendly, TypeScript-first frontend framework for building reactive web applications. It combines the composability of component-based development, the predictability of Redux-inspired state management, and the consistency of an opinionated application framework without inheriting their incidental complexity.

The framework should handle complexity so the developer doesn't have to.

AxiomJS should make ordinary applications easy to build, complex applications understandable, and both significantly easier for human developers and AI coding agents to maintain.

## Why AxiomJS?

Modern frontend development often requires developers to assemble a rendering library, router, state management library, HTTP client, form library, build tooling, and a collection of conventions. The resulting application may be capable but difficult to understand, maintain, and consistently extend.

AxiomJS offers a cohesive alternative: a small set of composable primitives, sensible defaults, predictable application behavior, and integrated capabilities that can be adopted incrementally.

AxiomJS is an original framework, not a wrapper around React, Angular, or Redux.

## Design principles

1. **Simplicity is a feature.** Every public API, abstraction, dependency, and configuration option must justify its existence. Prefer one obvious way to accomplish common tasks.
2. **Small core, complete experience.** Keep the reactive runtime exceptional in its simplicity. Provide application capabilities as first-party, independently adoptable modules.
3. **Reactivity by default.** Automatically track dependencies and update only the affected parts of the UI, without hook ordering rules or manual dependency arrays.
4. **Predictable state.** Shared state changes through explicit, named actions. The state transition model is observable, testable, and suitable for replay.
5. **Explicit behavior, minimal ceremony.** Keep business logic, side effects, application state, and presentation distinguishable without forcing excessive boilerplate or rigid file structures.
6. **Web standards first.** Build on TypeScript, JavaScript, HTML, CSS, and native browser capabilities. Avoid requiring a proprietary language or a framework-specific compiler.
7. **Safe by default.** Escape untrusted content, preserve accessible native semantics, and make lifecycle cleanup and error handling reliable.
8. **AI-friendly by design.** Favor locally understandable code, predictable conventions, strong typing, a discoverable API, and deterministic behavior. Agents should be able to make changes without reconstructing hidden framework knowledge.

## Developer experience

A developer should be able to create a component, maintain local state, compose other components, invoke application actions, and render a reactive view with minimal setup.

An illustrative component:

```typescript
import { component, state, html } from "axiom";

export default component(() => {
    const counter = state({ value: 0 });

    return () => html`
        <h1>Count: ${counter.value}</h1>
        <button @click=${() => counter.value++}>
            Increment
        </button>
    `;
});
```

The developer should not need to manually subscribe to changes, synchronize state with the DOM, or learn several unrelated abstractions to make this work.

The examples in this document illustrate the intended developer experience. Exact syntax, semantics, package names, and public APIs remain subject to design and validation.

## State management as a first-class capability

AxiomJS embraces Redux's core architectural ideas: unidirectional data flow, explicit actions, predictable state transitions, immutable committed state, and separation of side effects from state changes.

Rather than requiring an external Redux integration, AxiomJS should offer a first-party reactive store with a concise API.

```typescript
import { store } from "axiom";

export const counter = store({
    state: {
        count: 0
    },
    actions: {
        increment(draft) {
            draft.count++;
        },
        decrement(draft) {
            draft.count--;
        }
    }
});
```

Components consume reactive state and invoke actions:

```typescript
import { component, html } from "axiom";
import { counter } from "./counter";

export default component(() => () => html`
    <h1>${counter.count}</h1>
    <button @click=${counter.increment}>+</button>
    <button @click=${counter.decrement}>-</button>
`);
```

Draft mutation is illustrative API ergonomics, not permission to mutate committed shared state. The framework should preserve explicit action boundaries and expose read-only committed state.

Not every piece of state belongs in a shared store. Local component state should remain local, derived state should be computed, and asynchronous operations and external side effects should be modeled explicitly.

| Primitive | Intended responsibility |
| --- | --- |
| `component()` | Encapsulate and compose UI behavior |
| `html` | Declare reactive views |
| `state()` | Maintain local reactive state |
| `store()` | Maintain shared state through named actions |
| `computed()` | Derive values from reactive dependencies |
| `effect()` | Coordinate side effects with clear lifecycle and cleanup |

These concepts should share one reactive foundation, rather than introducing competing state models.

## Intended capabilities

### Core

- Fine-grained reactive dependency tracking and batched updates.
- Component composition, inputs, events, and predictable lifecycle management.
- Direct, targeted DOM rendering without a virtual DOM.
- Local state, derived state, and lifecycle-aware effects.
- Safe template interpolation and native event integration.

### First-party application modules

- Reactive stores with explicit actions, immutable committed state, and action history.
- Routing, navigation, and route parameters.
- Forms, validation, and submission lifecycle.
- HTTP integration with cancellation and consistent error handling.
- Developer tooling for inspecting components, tracing state transitions, and debugging.

Action replay, state restoration, middleware, persistence, and time-travel debugging are desired capabilities. Replay must distinguish deterministic state transitions from external side effects; replaying history must not inadvertently repeat network calls or other real-world actions.

Applications should be able to use only the capabilities they need.

## Engineering targets

These are initial targets, not claims about an existing implementation.

| Area | Target |
| --- | --- |
| Core runtime | Under 10 KB minified and gzip-compressed, measured on a defined production build |
| Runtime dependencies | Zero third-party runtime dependencies for the core |
| Build tooling | No mandatory Axiom-specific compilation step; ordinary TypeScript tooling remains supported |
| Performance | Targeted DOM updates, with performance verified by representative workloads |
| API | Small, consistent, strongly typed and discoverable |
| Modularity | Tree-shakable first-party modules without forcing unused features into an application |
| Quality | Observable behavior, automated unit and browser integration tests, and clear documentation |
| Accessibility | Preserve native HTML semantics and support accessible application patterns |

Compactness must not come at the expense of correctness, security, accessibility, or maintainability. Measure actual outcomes before making comparative claims against established frameworks.

## Initial delivery

The first milestone should prove that the foundational developer experience works before expanding the framework:

- Mount and unmount composable components.
- Update native DOM bindings from local reactive state.
- Derive state automatically and dispose reactive subscriptions safely.
- Manage shared state through named actions and observe resulting transitions.
- Demonstrate the primitives together in a small working application.
- Establish automated acceptance tests and measure the production core bundle.

Routing, forms, HTTP integration, and expanded developer tooling can build on that foundation rather than complicating the initial runtime.

## Non-goals

- Reproducing React, Angular, or Redux APIs for compatibility.
- Matching every feature of mature frameworks from the first release.
- Building a proprietary browser platform, template language, or mandatory compiler.
- Requiring centralized state for all component behavior.
- Creating abstractions merely to anticipate hypothetical future requirements.
- Claiming production readiness or superior performance before those claims are supported by evidence.

## Measures of success

AxiomJS succeeds when developers can implement representative frontend applications with fewer concepts, less incidental code, and less setup while preserving predictable behavior and architectural clarity.

It must be possible to explain the path from a user interaction to an action, a state transition, and a DOM update without understanding a large framework's internal machinery.

An AI coding agent should be able to understand an existing AxiomJS application, add a feature, and verify its behavior using the same clear conventions available to a human developer.

## Relationship to architecture

This document establishes product intent and design direction. It is not a final architecture specification or a commitment to illustrative API signatures. Detailed architectural decisions, constraints, and implementation conformance should be maintained separately through the repository's Continuum workflow.

The vision should guide architectural decisions, not be silently changed to justify implementation choices.

## Product specification

Read these documents together for the desired outcomes, developer experience, behavior and acceptance scenarios. Examples are illustrative until implemented and validated; they do not prescribe internal architecture.

| Specification | Focus |
| --- | --- |
| [Product requirements](docs/PRODUCT-REQUIREMENTS.md) | Scope, capabilities and delivery boundaries |
| [Design principles](docs/DESIGN-PRINCIPLES.md) | Quality attributes, constraints and trade-offs |
| [Developer experience](docs/DEVELOPER-EXPERIENCE.md) | Project setup, tooling and conventions |
| [Components](docs/COMPONENTS.md) | Composition, inputs, events and lifetime |
| [Reactivity](docs/REACTIVITY.md) | Local state, derived values, dependency tracking and effects |
| [State management](docs/STATE-MANAGEMENT.md) | Redux-inspired stores, actions, snapshots and side effects |
| [Data binding](docs/DATA-BINDING.md) | DOM, forms, events, keyed lists and conditional rendering |
| [Routing](docs/ROUTING.md) | Navigation, nested routes and route guards |
| [Forms](docs/FORMS.md) | Validation and submission lifecycle |
| [HTTP and async](docs/HTTP-AND-ASYNC.md) | Requests, resources, errors and cancellation |
| [Developer tools](docs/DEVELOPER-TOOLS.md) | Diagnostics, action history and debugging |
| [Use cases](docs/USE-CASES.md) | Representative application scenarios |
| [Acceptance criteria](docs/ACCEPTANCE-CRITERIA.md) | Observable, testable release gates |

### Reference applications

- [Counter](docs/examples/COUNTER.md) — reactive local state and composition.
- [Todo](docs/examples/TODO.md) — shared state, actions, forms of binding and lists.
- [Product catalogue](docs/examples/PRODUCT-CATALOG.md) — routing, HTTP, asynchronous behavior and cart state.
- [Admin dashboard](docs/examples/ADMIN-DASHBOARD.md) — nested routes, forms, permissions-aware UI and data changes.

### Development and recovery workflow

1. Use the product specifications and examples as the starting context for implementation.
2. Let the implementing agent decide how to build the framework within the documented outcomes and constraints. Resolve meaningful ambiguities explicitly.
3. Implement runnable reference applications and execute the acceptance scenarios. Record actual test evidence and any remaining gaps.
4. Recover the Continuum model from the implementation, including technology bindings and conformance assessment.
5. Review the recovered architecture and evidence against this vision and the specification set before acceptance.

The specification documents are product intent, not the recovered architecture model. Do not alter requirements just to fit implementation shortcuts.
