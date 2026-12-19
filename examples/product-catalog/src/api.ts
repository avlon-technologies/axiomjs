import { createHttp } from "axiomjs";
import { createMockApi } from "example-kit/mock-api";

export type Product = { id: string; name: string; cents: number };

const products: Product[] = [
  { id: "p1", name: "Mug", cents: 1200 },
  { id: "p2", name: "Notebook", cents: 800 },
  { id: "p3", name: "Bag", cents: 3500 },
];

export const mockApi = createMockApi({
  "GET /api/products": ({ query }) => products.filter(({ name }) => name.toLowerCase().includes((query.get("q") ?? "").trim().toLowerCase())),
  "GET /api/products/:id": ({ params }) => products.find(({ id }) => id === params.id) ?? Response.json({ message: "Not found" }, { status: 404 }),
});

/** Replace `fetch` (or leave it out) to use a real service. */
export const http = createHttp({ base: "/api", fetch: mockApi.fetch });
