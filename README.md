# AxiomJS

> Less framework. More application.

A compact, TypeScript-first frontend framework: reactive components, shared state, routing, forms and HTTP in one small toolkit. No compiler, no virtual DOM, no runtime dependencies.

```ts
import { component, html, mount, state } from "axiomjs";

const Counter = component(() => {
  const count = state({ value: 0 });
  return () => html`
    <h1>Count: ${count.value}</h1>
    <button @click=${() => count.value++}>Increment</button>
  `;
});

mount(Counter, document.querySelector("#app"));
```

- **[Guide](docs/GUIDE.md)**: the delivered API, with its exact behavior.
- **[Vision](VISION.md)** and the specifications it links to: the product intent.
- **[Implementation report](IMPLEMENTATION-REPORT.md)**: what was built, the evidence, and known limitations.

## Run the examples

You need Node.js 22 or later. `npm install` also builds the framework.

```sh
npm install
npm run dev:counter     # http://localhost:5171  local state and composition
npm run dev:todo        # http://localhost:5172  a store, lists and persistence
npm run dev:catalog     # http://localhost:5173  routing, HTTP and a cart
npm run dev:admin       # http://localhost:5174  nested routes, forms and permissions
```

Add `?devtools` to the address of any example except the counter to see its action history. The catalogue and dashboard use a mock API that runs in the page, so they need no backend.

## Start an application

The package is not published to npm yet, so create your application inside this workspace. Copy `examples/counter` to `examples/my-app`, then change `name` and the port in its `package.json`.

```sh
npm install
npm run dev -w my-app
npm run build -w my-app     # static files in examples/my-app/dist
npm run preview -w my-app
```

An application is an `index.html`, a `src/main.ts` that calls `mount`, and the modules it imports. Any TypeScript tooling works; the examples use Vite without plugins or configuration.

## Work on the framework

| Command | Purpose |
| --- | --- |
| `npm run build` | Build the framework, then the examples |
| `npm run typecheck` | Check all code and type tests. Build first |
| `npm run check:docs` | Type-check the examples in the documentation |
| `npm run test:unit` | Logic tests in Node.js |
| `npm run test:browser` | Framework tests in Chromium, Firefox and WebKit |
| `npm run test:e2e` | Acceptance tests of the built examples in the same browsers. Build first |
| `npm run size` | Compressed sizes; fails if the core exceeds 10,000 bytes |
| `npm run bench` | Speed and memory compared with hand-written DOM code |
| `npm run verify` | Everything except the benchmark |

The browser tests need `npx playwright install chromium firefox webkit` once. Set `BROWSERS=chromium` to run the framework tests in one browser. To run the acceptance tests of one example, name its file, and optionally an engine: `npm run test:e2e -- todo --project=chromium`.

| Path | Content |
| --- | --- |
| `packages/axiomjs/src` | The framework |
| `packages/axiomjs/test` | Unit, browser and type tests |
| `examples/*` | The four reference applications, with logic tests in `test/*.test.ts`, and `kit`, which holds their mock API and shared styles |
| `tests/e2e` | Acceptance tests of the reference applications |
| `scripts` | Size, benchmark and documentation checks |
