import "example-kit/style.css";
import { mount, persist } from "axiomjs";
import { mockApi } from "./api";
import { router } from "./router";
import { session } from "./session";
import { users } from "./users";

// Explicitly keeps the simulated sign-in for this tab. A real application should prefer an HttpOnly cookie.
persist(session, { key: "axiom-admin-session", include: ["token", "canEditUsers"], storage: sessionStorage });

mount(router.outlet(), document.querySelector("#app"));

// For trying failures in the console: mockApi.fail("PUT", 500); mockApi.delay("GET /api/users", 2000)
Object.assign(window, { mockApi });

if (new URLSearchParams(location.search).has("devtools")) {
  void import("example-kit/devtools").then(({ showHistory }) => showHistory({ Session: session, Users: users }, ["token"]));
}
