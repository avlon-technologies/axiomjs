# Reference application: Product catalogue

[Use cases](../USE-CASES.md) · UC03 · Complete initial product

## User outcome

A shopper can browse a product list, search, open product details, add products to a cart and adjust quantities. The cart summary persists as the user navigates. Network errors provide retry; slow searches never overwrite more recent results.

This is a mock shopping experience only; payment, checkout and production backend are out of scope.

## Routes and fixtures

| Route | Outcome |
| --- | --- |
| /products?q= | Searchable catalogue (query reflected in URL) |
| /products/:id | Product detail or not-found |
| /cart | Cart items, quantities and derived subtotal |

Fixture GET /api/products?q= returns filtered entries: p1 Mug, 12.00; p2 Notebook, 8.00; p3 Bag, 35.00. GET /api/products/:id returns one product or 404. Use currency minor units in calculations, e.g. 1200 cents for p1; format for display.

## Illustrative slices

```ts
const cart = store({
  state: { lines: [] as { id: string; name: string; cents: number; qty: number }[] },
  actions: {
    add(draft, product: { id: string; name: string; cents: number }) {
      const existing = draft.lines.find(x => x.id === product.id);
      if (existing) existing.qty++;
      else draft.lines.push({ ...product, qty: 1 });
    },
    remove(draft, id: string) {
      draft.lines = draft.lines.filter(x => x.id !== id);
    }
  }
});
const subtotal = computed(() =>
  cart.lines.reduce((sum, line) => sum + line.qty * line.cents, 0)
);
```

```ts
// currentQuery is a reactive route query value in the delivered API.
const products = resource(async ({ signal }) => {
  const r = await fetch("/api/products?q=" +
    encodeURIComponent(currentQuery.value), { signal });
  if (!r.ok) throw new Error("Catalogue unavailable");
  return await r.json();
});
```

The reference implementation must reload when search changes, provide quantity adjustment actions, accessible native links, and display actual loading, empty, error and success states.

## Acceptance

1. Start at /products: show three products and empty cart. Search "mug": show p1; URL reflects query.
2. Open p1 details; add twice, navigate to p2 and add once. Cart total is 32.00 and item count is 3.
3. Navigate back/forward and directly refresh the product route using documented hosting configuration; route content matches URL.
4. Remove p1 from cart; remaining total is 8.00. Cart badge agrees across navigation.
5. Search A then B with controlled response delays (A resolves last); only B results appear.
6. GET returns 500; show failure and retry. Retry succeeds. No results yields an explicit empty state.
7. Unknown product gives a product not-found result; leaving a pending detail load cancels or ignores it.
8. Cart modifications are explicit named actions; search and HTTP side effects do not replay as cart writes.

Use deterministic fixtures and fake request delays/failures, no real payments or customer data.
