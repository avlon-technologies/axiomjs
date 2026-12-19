import { component, effect, html } from "axiomjs";
import { itemCount } from "./cart";
import { router } from "./router";

export const App = component(() => {
  let main!: HTMLElement;
  let shown = router.path;
  // After navigation, continue from the new page for keyboard and screen reader users.
  effect(() => {
    if (router.path !== shown) main.focus();
    shown = router.path;
  });
  const current = (path: string) => (router.path === path ? "page" : null);

  return () => html`
    <header>
      <nav aria-label="Main">
        <a href="/products" aria-current=${current("/products")}>Products</a>
        <a href="/cart" aria-current=${current("/cart")}>Cart (<span id="count">${itemCount.value}</span>)</a>
      </nav>
    </header>
    <main tabindex="-1" ref=${(element: HTMLElement) => (main = element)}>${router.outlet()}</main>
  `;
});
