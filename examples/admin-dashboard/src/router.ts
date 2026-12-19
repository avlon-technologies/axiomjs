import { component, createRouter, html } from "axiomjs";
import { Dashboard, Summary, UserList } from "./Dashboard";
import { EditUser } from "./EditUser";
import { session } from "./session";
import { SignIn } from "./SignIn";

const NotFound = component(() => () => html`<main><h1>Page not found</h1><a href="/dashboard">Dashboard</a></main>`);

export const router = createRouter({
  routes: [
    { path: "/", redirect: "/dashboard" },
    {
      path: "/dashboard",
      component: Dashboard,
      children: [
        { path: "", component: Summary },
        { path: "users", component: UserList },
        {
          path: "users/:id/edit",
          component: EditUser,
          guard: ({ path }) => session.canEditUsers || { redirect: `/sign-in?next=${encodeURIComponent(path)}` },
        },
      ],
    },
    { path: "/sign-in", component: SignIn },
    { path: "*", component: NotFound },
  ],
});
