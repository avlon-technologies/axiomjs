# HTTP and asynchronous behavior

[Product requirements](PRODUCT-REQUIREMENTS.md) · P08 · Complete initial product

## Outcome

Developers build API-backed applications with explicit, predictable loading, success, empty, error and cancellation states, without repeated boilerplate or unsafe async state updates.

## Example

```ts
import { component, html, resource, when, each } from "axiomjs";

const Products = component(() => {
  const products = resource(async ({ signal }) => {
    const response = await fetch("/api/products", { signal });
    if (!response.ok) throw new Error("Unable to load products");
    return await response.json() as { id: string; name: string }[];
  });

  return () => html`
    ${when(products.pending, () => html`<p>Loading…</p>`)}
    ${when(products.error, () => html`
      <p>Could not load products.</p>
      <button @click=${() => products.reload()}>Retry</button>
    `)}
    ${when(products.data, () => html`
      <ul>${each(products.data ?? [], p => p.id, p => html`<li>${p.name}</li>`)}</ul>
    `)}
  `;
});
```

A resource is an illustrative developer-facing concept for connecting async work to reactive UI. A first-party HTTP helper may wrap native fetch but must not obscure standard HTTP behavior.

## Requirements

- Support typed request/response handling, methods, headers, query parameters, JSON and no-content responses; distinguish transport failures, unsuccessful HTTP status and response decoding errors.
- A request exposes cancellation via standard AbortSignal or equivalent interoperability. A component-scoped resource cancels when possible and ignores stale results after change or disposal.
- Repeated loads for different inputs must not allow an old response to overwrite the most recent result. Document how pending/previous data and errors are displayed during reload.
- A resource can optionally debounce reloads caused by changing inputs, for cases such as search boxes. Illustrative syntax: `resource(load, { debounce: 250 })`, in milliseconds. It is off by default. The initial load and an explicit reload run immediately, and disposal cancels a waiting load. Document what pending and previous data show during the wait.
- Provide a clear reload/retry path. Do not automatically repeat unsafe write requests. Any retry policy has explicit limits and is opt-in for non-idempotent operations.
- Integrate with shared stores through named actions; abort/cancel status is distinguishable from failure where appropriate.
- Support common application-wide request configuration and optional interception for headers, errors and monitoring without coupling to a particular auth provider. Do not leak authorization headers or response bodies by default.
- Credential handling uses ordinary browser security boundaries. The toolkit must not bypass CORS, imply secret storage in frontend code is safe, or claim a frontend route guard protects a backend.
- Test with deterministic fake transports or mocked APIs without requiring a real network service.

## Acceptance scenarios

- Successful GET renders data; empty response renders meaningful empty state; HTTP error renders a retry action.
- Retry a failed read and observe successful recovery.
- Search for A then B; B resolves first, A last; B remains displayed.
- With debounce enabled, change a search input several times within the interval; one request is sent, using the latest value. Dispose during the wait; no request is sent.
- Navigate away while a resource is pending; no late UI mutation or resource leak.
- Simulate network failure, cancellation, malformed JSON, and 204; each has documented behavior.
- Submit a write that fails; no automatic duplicate write occurs. Explicit retry follows application policy.

## Non-goals

A backend framework, automatic authentication, offline sync, generalized data caching or automatic retry of every HTTP operation.
