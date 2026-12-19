import { bind, component, each, effect, html, HttpError, resource, when, type RouteProps } from "axiomjs";
import { http, type Product } from "./api";
import { cart, itemCount, price, subtotal } from "./cart";
import { router } from "./router";

export const Products = component((props: RouteProps) => {
  const products = resource(({ signal }) => http.get<Product[]>("/products", { query: { q: props.query.q }, signal }), { debounce: 150 });
  effect(() => {
    document.title = "Products";
  });

  /** The URL holds the search, so it survives a refresh and can be shared. */
  const search = bind(
    () => props.query.q ?? "",
    (text) => void router.navigate(text ? `/products?q=${encodeURIComponent(text)}` : "/products", { replace: true }),
  );

  return () => html`
    <h1>Products</h1>
    <form class="inline" role="search" @submit=${(event: Event) => event.preventDefault()}>
      <label for="search">Search</label>
      <input id="search" type="search" bind:value=${search}>
    </form>
    <p role="status">${products.pending && "Loading…"}</p>
    ${when(products.error, () => html`
      <p class="problem" role="alert">Products are unavailable.</p>
      <button @click=${products.reload}>Retry</button>
    `)}
    ${when(products.data, (list) => when(list.length, () => html`
      <ul class="plain">
        ${each(list, (product) => product.id, (product) => html`
          <li>
            <a class="grow" href="/products/${product.id}">${product.name}</a>
            ${price(product.cents)}
            <button aria-label="Add ${product.name} to cart" @click=${() => cart.add(product)}>Add</button>
          </li>
        `)}
      </ul>
    `, () => html`<p>No products match.</p>`))}
  `;
});

export const ProductDetail = component((props: RouteProps<"/products/:id">) => {
  const product = resource(({ signal }) => http.get<Product>(`/products/${encodeURIComponent(props.params.id)}`, { signal }));
  effect(() => {
    document.title = product.data?.name ?? "Product";
  });

  return () => {
    // While another product loads, do not show the previous one under its URL.
    if (product.pending) return html`<p role="status">Loading…</p>`;
    if (product.error instanceof HttpError && product.error.status === 404) return html`<h1>Product not found</h1><a href="/products">All products</a>`;
    return product.data
      ? html`
          <h1>${product.data.name}</h1>
          <p>${price(product.data.cents)}</p>
          <button @click=${() => cart.add(product.data!)}>Add to cart</button>
        `
      : html`
          <p class="problem" role="alert">This product is unavailable.</p>
          <button @click=${product.reload}>Retry</button>
        `;
  };
});

export const Cart = component(() => {
  effect(() => {
    document.title = `Cart (${itemCount.value})`;
  });
  return () => html`
    <h1>Cart</h1>
    ${when(cart.lines.length, () => html`
      <ul class="plain">
        ${each(cart.lines, (line) => line.id, (line) => html`
          <li>
            <a class="grow" href="/products/${line.id}">${line.name}</a>
            <button aria-label="One less ${line.name}" disabled=${line.quantity === 1} @click=${() => cart.decrease(line.id)}>−</button>
            <span aria-label="Quantity of ${line.name}" role="img">${line.quantity}</span>
            <button aria-label="One more ${line.name}" @click=${() => cart.add({ id: line.id, name: line.name, cents: line.cents })}>+</button>
            ${price(line.quantity * line.cents)}
            <button aria-label="Remove ${line.name}" @click=${() => cart.remove(line.id)}>Remove</button>
          </li>
        `)}
      </ul>
      <p>Subtotal: <strong id="subtotal">${price(subtotal.value)}</strong></p>
    `, () => html`<p>Your cart is empty.</p>`)}
  `;
});

export const NotFound = component(() => () => html`<h1>Page not found</h1><a href="/products">All products</a>`);
