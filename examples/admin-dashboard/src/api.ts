import { createHttp } from "axiomjs";
import { createMockApi } from "example-kit/mock-api";
import { session } from "./session";

export type User = { id: string; name: string; email: string; active: boolean };
export type Role = "viewer" | "editor";

const users: User[] = [
  { id: "u1", name: "Alex", email: "alex@example.test", active: true },
  { id: "u2", name: "Sam", email: "sam@example.test", active: false },
];
const missing = () => Response.json({ message: "Not found" }, { status: 404 });

/** The service decides who may write. The route guard in the browser only guides the user. */
export const mockApi = createMockApi({
  "POST /api/session": ({ body }) => ({ token: `mock-${body.role}-token`, canEditUsers: body.role === "editor" }),
  "GET /api/users": () => users,
  "GET /api/users/:id": ({ params }) => users.find(({ id }) => id === params.id) ?? missing(),
  "PUT /api/users/:id": ({ params, body, request }) => {
    if (request.headers.get("authorization") !== "Bearer mock-editor-token") return Response.json({ message: "Forbidden" }, { status: 403 });
    const user = users.find(({ id }) => id === params.id);
    if (!user) return missing();
    const errors: Record<string, string> = {};
    if (!String(body.name ?? "").trim()) errors.name = "Required";
    if (!String(body.email ?? "").includes("@")) errors.email = "Invalid email";
    if (users.some(({ id, email }) => id !== user.id && email === body.email)) errors.email = "Another user has this email";
    if (Object.keys(errors).length) return Response.json(errors, { status: 400 });
    return Object.assign(user, { name: body.name, email: body.email, active: !!body.active });
  },
});

export const http = createHttp({
  base: "/api",
  headers: (): HeadersInit => (session.token ? { authorization: `Bearer ${session.token}` } : {}),
  fetch: mockApi.fetch,
});
