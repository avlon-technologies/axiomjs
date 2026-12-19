# AxiomJS

**Less framework. More application.**

AxiomJS is a compact, TypeScript-first frontend framework for building reactive web applications with predictable state and minimal boilerplate.

It combines composable UI components, Redux-inspired state management, routing, forms, and HTTP in one modular toolkit. It uses direct DOM updates instead of a virtual DOM, requires no framework-specific compiler, and has no third-party runtime dependencies.

[Get started](#getting-started) · [Developer guide](https://github.com/avlon-technologies/axiomjs/blob/axiomjs-implementation/docs/GUIDE.md) · [Examples](#reference-applications) · [Vision](VISION.md) · [License](LICENSE)

> **Early development — v0.1.0.** The framework is currently available from the [implementation branch](https://github.com/avlon-technologies/axiomjs/tree/axiomjs-implementation). It has not been published to npm. APIs may evolve as the project matures.

## A simpler way to build reactive applications

```ts
import { component, html, mount, state } from "axiomjs";

const Counter = component(() => {
  const count = state({ value: 0 });

  return () => html`
    <h1>Count: ${count.value}</h1>
    <button @click=${() => count.value++}>
      Increment
    </button>
  `;
});

mount(Counter, document.querySelector("#app"));
```

The component owns its local state. AxiomJS tracks reactive reads and updates the affected DOM when state changes. No manual subscriptions, dependency arrays, or framework-specific compilation step are required.

## Why AxiomJS?

- **Compact by design.** A small reactive core with optional, tree-shakable application modules.
- **Predictable state.** Explicit, named actions and immutable committed shared state, with observable transitions and optional history.
- **One reactive model.** Local state, derived values, effects, shared stores, and asynchronous data work together without competing abstractions.
- **Web standards first.** Write TypeScript, HTML templates, and CSS; use native browser events and ordinary tooling.
- **Batteries included, not forced.** First-party routing, forms, HTTP, and developer tools are available when needed.
- **Readable and maintainable.** A small, discoverable API supports local reasoning by people and AI coding agents.

## Predictable shared state

AxiomJS brings Redux-inspired state management directly into the framework. Define the initial state and named actions together, rather than wiring separate action types, reducers, and subscriptions.

```ts
import { component, html, store } from "axiomjs";

const counter = store({
  name: "counter",
  state: { count: 0 },
  actions: {
    increment(draft) {
      draft.count++;
    },
    decrement(draft) {
      draft.count--;
    }
  }
});

const Counter = component(() => () => html`
  <h1>${counter.count}</h1>
  <button @click=${counter.decrement}>−</button>
  <button @click=${counter.increment}>+</button>
`);
```

Action drafts are editable within synchronous transitions. Committed state is read-only, snapshots remain stable, and components consume shared state through the same reactive model as local state. Side effects remain explicit.

## Capabilities

| Area | Capabilities |
| --- | --- |
| Components | Composition, typed inputs, events and lifecycle cleanup |
| Reactivity | Local state, computed values, effects and batched DOM updates |
| Data binding | Safe text and attributes, native events, two-way controls, conditional views and keyed lists |
| Shared state | Named actions, immutable snapshots, observation, replay and explicit persistence |
| Routing | Parameters, query strings, nested views, browser history and navigation guards |
| Forms | Typed values, validation, submission state and server error feedback |
| HTTP and async | Request helpers, reactive resources, cancellation, retry and stale response protection |
| Developer tools | Action history, state inspection, redaction and time-travel capabilities |

The [developer guide](https://github.com/avlon-technologies/axiomjs/blob/axiomjs-implementation/docs/GUIDE.md) describes the delivered APIs and their limitations.

## Small by design

Measured on the initial v0.1.0 implementation; sizes are minified and gzip-compressed.

| Bundle | Size |
| --- | ---: |
| Reactive core | **8.22 KB** |
| Core + store + router + forms + HTTP/resources | **13.46 KB** |
| All main package exports, including persistence | **13.92 KB** |
| Optional developer tooling (additional) | 0.87 KB |

The core is below its 10 KB target. The measurement uses esbuild with an ES2022 target and gzip level 9; it is reproducible with `npm run size`. Actual application bundles vary according to imports, application code and build settings.

In the initial benchmark, AxiomJS completed a representative 1,000-row DOM workload in 1.11× the time of a hand-written DOM implementation. This is a workload-specific result on one machine, not a claim of universal performance or superiority over other frameworks. See the [implementation report](https://github.com/avlon-technologies/axiomjs/blob/axiomjs-implementation/IMPLEMENTATION-REPORT.md) for methodology, individual operations and memory observations.

## Getting started

Requires Node.js 22 or later, npm, and a modern browser.

```sh
git clone --branch axiomjs-implementation https://github.com/avlon-technologies/axiomjs.git
cd axiomjs
npm install
npm run dev:counter
```

Open [http://localhost:5171](http://localhost:5171).

Installation builds the framework using standard TypeScript tooling. The repository uses npm workspaces and Vite for its reference applications. AxiomJS itself does not require Vite.

### Start your own application

Until the package is published to npm, work inside this repository:

1. Copy `examples/counter` to `examples/my-app`.
2. Update the workspace package name to `my-app` and choose an unused port in its `package.json`.
3. Modify `src/main.ts` and your application components.

```sh
npm install
npm run dev -w my-app
npm run build -w my-app
npm run preview -w my-app
```

The production build consists of static files in `examples/my-app/dist`.

## Reference applications

Explore four progressively richer examples, all built with AxiomJS.

| Application | What it demonstrates | Run |
| --- | --- | --- |
| [Counter](https://github.com/avlon-technologies/axiomjs/tree/axiomjs-implementation/examples/counter) | Components, independent local state and derived values | `npm run dev:counter` |
| [Todo](https://github.com/avlon-technologies/axiomjs/tree/axiomjs-implementation/examples/todo) | Shared state, filters, keyed lists, history and persistence | `npm run dev:todo` |
| [Product catalogue](https://github.com/avlon-technologies/axiomjs/tree/axiomjs-implementation/examples/product-catalog) | Routing, search, asynchronous data and shopping cart | `npm run dev:catalog` |
| [Admin dashboard](https://github.com/avlon-technologies/axiomjs/tree/axiomjs-implementation/examples/admin-dashboard) | Nested routes, forms, validation, permissions-aware UI and errors | `npm run dev:admin` |

The catalogue and dashboard use an in-page mock API, so no backend or credentials are needed. The mock authorization scenarios illustrate behavior; production authorization must be enforced on the server.

Add `?devtools` to the URL of any example except the counter to see its optional action history.

## Development and verification

```sh
npm install
npx playwright install chromium firefox webkit
npm run verify
```

| Command | Purpose |
| --- | --- |
| `npm run build` | Build the framework and reference applications |
| `npm run typecheck` | Check TypeScript source and type tests |
| `npm run check:docs` | Type-check documentation examples |
| `npm run test:unit` | Run logic tests in Node.js |
| `npm run test:browser` | Run framework tests across three browser engines |
| `npm run test:e2e` | Test the built reference applications |
| `npm run size` | Measure production bundles and enforce the core size budget |
| `npm run bench` | Measure representative rendering and memory behavior |
| `npm run verify` | Run the build, type, documentation, size and automated test checks |

The initial implementation report records 327 passing tests, 26 satisfied acceptance criteria and production example tests in Chromium, Firefox, and WebKit. These results describe that implementation run; they do not substitute for continuous integration or independent validation.

## Project status

AxiomJS is an early-stage framework. It is currently seeking feedback on its API, developer experience, correctness and efficiency. Production readiness has not been established.

Current limitations include no server-side rendering, limited dynamic SVG support, and additional work needed for real-device, assistive-technology and performance validation. The [implementation report](https://github.com/avlon-technologies/axiomjs/blob/axiomjs-implementation/IMPLEMENTATION-REPORT.md) records known limitations and evidence.

## Documentation

- [Vision](VISION.md) — purpose, principles, and product specifications.
- [Developer guide](https://github.com/avlon-technologies/axiomjs/blob/axiomjs-implementation/docs/GUIDE.md) — the implemented developer API.
- [Design principles](docs/DESIGN-PRINCIPLES.md) — simplicity, performance, memory and design trade-offs.
- [Acceptance criteria](docs/ACCEPTANCE-CRITERIA.md) — observable framework outcomes.
- [Implementation report](https://github.com/avlon-technologies/axiomjs/blob/axiomjs-implementation/IMPLEMENTATION-REPORT.md) — delivery evidence and limitations.

## Contributing

Feedback, bug reports and focused contributions are welcome. For changes to the framework, start with the vision and relevant product specification, include a reproducible example or test, and run the verification commands before submitting a pull request.

## License

AxiomJS is licensed under the [MIT License](LICENSE). See [license scope](LICENSE-SCOPE.md) for separately licensed Continuum integration materials.

Copyright © 2026 Avlon Technologies Inc.
