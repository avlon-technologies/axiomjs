# Developer experience

[Product requirements](PRODUCT-REQUIREMENTS.md) · P01

## Outcome

A developer should start with a small TypeScript application, understand its entry point, render an interactive view, and build it for static hosting without assembling multiple unrelated frontend libraries.

## Typical workflow

1. Create or install a minimal project using the documented stable package(s) and standard JS tooling.
2. Start a development server using a documented command.
3. Compose components and add local state; introduce a store only when state is shared.
4. Add first-party routing, forms or HTTP modules as needed.
5. Run tests and a type check; build deployable static assets.

Illustrative application layout (not mandatory):

```text
src/
  main.ts
  App.ts
  components/
  stores/
  routes/
index.html
package.json
```

Illustrative entry point:

```ts
import { mount } from "axiomjs";
import App from "./App";

const dispose = mount(App, document.querySelector("#app")!);
// dispose() when the host removes this application.
```

```html
<main id="app"></main>
```

The delivered getting-started guide must provide actual working commands, package names, and imports. The name "axiom" here is not a reserved/published package claim.

## Expectations

- No framework-specific compiler required; TypeScript and JavaScript consumption supported.
- A single obvious starting point and few configuration decisions. Optional scaffolding or hot reload may be offered but is not a prerequisite.
- Native HTML, CSS and browser APIs usable without framework-specific wrappers for ordinary operations.
- Strong inference for component props, local state, actions and module APIs. Incorrect usage produces meaningful type errors where possible.
- Useful diagnostics for invalid mounts, unsupported bindings and lifecycle violations.
- All first-party modules follow consistent naming, error and lifecycle conventions. Applications may omit unused modules.
- The same components and domain logic can be tested without a live backend; pure state logic can run without the DOM.

## Acceptance

Starting from the published repository instructions, a developer or coding agent can install, start, change a counter component, test and build the app without undocumented steps. The production app runs with no dependency on the development server. Incorrect prop/action payloads fail type checking. Two separate roots can mount and dispose without interfering.

## Non-goals

No mandatory scaffolding CLI, opinionated CSS solution, backend project structure, dependency injection container or bundler.
