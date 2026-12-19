import { createRouter } from "axiomjs";
import { Cart, NotFound, ProductDetail, Products } from "./pages";

export const router = createRouter({
  routes: [
    { path: "/", redirect: "/products" },
    { path: "/products", component: Products },
    { path: "/products/:id", component: ProductDetail },
    { path: "/cart", component: Cart },
    { path: "*", component: NotFound },
  ],
});
