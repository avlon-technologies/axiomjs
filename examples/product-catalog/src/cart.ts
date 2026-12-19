import { computed, store } from "axiomjs";
import type { Product } from "./api";

export type Line = Product & { quantity: number };

export const cart = store({
  name: "cart",
  state: { lines: [] as Line[] },
  actions: {
    add(draft, product: Product) {
      const line = draft.lines.find(({ id }) => id === product.id);
      if (line) line.quantity++;
      else draft.lines.push({ ...product, quantity: 1 });
    },
    decrease(draft, id: string) {
      const line = draft.lines.find((line) => line.id === id);
      if (line && line.quantity > 1) line.quantity--;
    },
    remove(draft, id: string) {
      draft.lines = draft.lines.filter((line) => line.id !== id);
    },
  },
});

export const itemCount = computed(() => cart.lines.reduce((sum, line) => sum + line.quantity, 0));
export const subtotal = computed(() => cart.lines.reduce((sum, line) => sum + line.quantity * line.cents, 0));

/** Amounts stay in whole cents until they are shown. */
export const price = (cents: number) => (cents / 100).toFixed(2);
