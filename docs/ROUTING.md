# Routing

[Product requirements](PRODUCT-REQUIREMENTS.md) · P06 · Complete initial product

## Outcome

Application URLs represent navigable views. The developer can declare routes, parameters, nested layouts and navigation without manually coordinating browser history and view lifetime.

## Example

```ts
import { createRouter, component, html } from "axiomjs";
import Home from "./Home";
import Product from "./Product";
import NotFound from "./NotFound";

const router = createRouter({
  routes: [
    { path: "/", component: Home },
    { path: "/products/:id", component: Product },
    { path: "*", component: NotFound }
  ]
});

const App = component(() => () => html`
  <nav><a href="/">Home</a> <a href="/products/p1">Product</a></nav>
  ${router.outlet()}
`);
```

Routes provide typed or validated parameter access; navigation may also use an explicit helper.

## Requirements

- Define a route table, match static and parameterized paths, expose decoded params and query parameters, and provide a predictable not-found view.
- Nested routes support persistent layout and independently mounted child views.
- Normal browser back/forward and address changes resolve the correct view; programmatic navigation and ordinary internal links integrate with history without full reload where appropriate.
- Preserve link semantics, modified clicks, external links, downloads and new-tab use. Do not intercept unrelated URLs.
- Support replace navigation, route redirects and guarded navigation with explicit allow/redirect/deny outcomes. Pending guards must not commit stale navigation.
- Guard decisions improve UI navigation only; server authorization must still protect APIs and data. Do not provide a false security boundary.
- Route-scoped components clean up subscriptions and cancel/ignore stale async work on exit. Changes within a persistent layout preserve its identity.
- Document history/base-path behavior and static-host deep-link fallback requirements; a refresh on a known route works with the documented hosting configuration.
- Provide understandable errors for ambiguous routes and malformed navigation.

## Acceptance scenarios

- Open /products/p1 directly and render p1; navigate to p2, then back and forward; UI and URL agree.
- Refresh a valid deep link using documented static hosting configuration; render same view.
- Navigate between nested tabs; persistent parent state remains, exited child cleans up.
- Enter unknown path; not-found renders, with URL handled consistently.
- Reject protected navigation or redirect to sign-in; late resolution of an abandoned guard cannot overwrite current route.
- Ctrl-click an internal anchor and click an external link; native behavior remains intact.

## Non-goals

Server routing, authentication/authorization service, mandatory file-based routing, or backend integration with a particular hosting provider.
