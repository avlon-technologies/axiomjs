import { component, each, effect, html, resource, when, type Renderable, type RouteProps } from "axiomjs";
import { router } from "./router";
import { session } from "./session";
import { loadUsers, users } from "./users";

/** Stays mounted while its child pages change. */
export const Dashboard = component((props: RouteProps) => {
  let main!: HTMLElement;
  let shown = router.path;
  const loading = resource(({ signal }) => loadUsers(signal));
  effect(() => {
    if (router.path !== shown) main.focus();
    shown = router.path;
  });
  const current = (path: string) => (router.path === path ? "page" : null);

  return () => html`
    <header>
      <nav aria-label="Dashboard">
        <a href="/dashboard" aria-current=${current("/dashboard")}>Summary</a>
        <a href="/dashboard/users" aria-current=${current("/dashboard/users")}>Users</a>
      </nav>
      <button @click=${loading.reload}>Refresh</button>
      ${session.token
        ? html`<span>${session.canEditUsers ? "Editor" : "Viewer"} <button @click=${session.signOut}>Sign out</button></span>`
        : html`<a href="/sign-in">Sign in</a>`}
    </header>
    <main tabindex="-1" ref=${(element: HTMLElement) => (main = element)}>${props.outlet}</main>
  `;
});

const whenLoaded = (view: () => Renderable): Renderable => {
  if (users.status === "failed") return html`<p class="problem" role="alert">Users could not be loaded. Use Refresh to try again.</p>`;
  return users.list.length ? view() : html`<p role="status">Loading…</p>`;
};

export const Summary = component(() => {
  effect(() => {
    document.title = "Summary";
  });
  return () => html`
    <h1>Summary</h1>
    ${whenLoaded(() => html`
      <p><strong id="total">${users.list.length}</strong> users</p>
      <p><strong id="active">${users.list.filter((user) => user.active).length}</strong> active</p>
    `)}
  `;
});

export const UserList = component(() => {
  effect(() => {
    document.title = "Users";
  });
  return () => html`
    <h1>Users</h1>
    ${whenLoaded(() => html`
      <table>
        <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
        <tbody>
          ${each(users.list, (user) => user.id, (user) => html`
            <tr>
              <td>${user.name}</td>
              <td>${user.email}</td>
              <td>${user.active ? "Active" : "Inactive"}</td>
              <td><a href="/dashboard/users/${user.id}/edit" aria-label="Edit ${user.name}">Edit</a></td>
            </tr>
          `)}
        </tbody>
      </table>
    `)}
    ${when(!session.canEditUsers, () => html`<p>Editing needs a sign-in with permission.</p>`)}
  `;
});
