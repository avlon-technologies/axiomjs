import { component, effect, form, FormError, html, HttpError, resource, when, type RouteProps } from "axiomjs";
import { http, type User } from "./api";
import { router } from "./router";
import { users } from "./users";

const UserForm = component(({ user }: { user: User }) => {
  const editor = form({
    initial: { name: user.name, email: user.email, active: user.active },
    validate: (values) => ({
      name: values.name.trim() ? undefined : "Required",
      email: values.email.includes("@") ? undefined : "Invalid email",
    }),
    async submit(values, { signal }) {
      try {
        users.updated(await http.put<User>(`/users/${user.id}`, values, { signal }));
      } catch (error) {
        if (error instanceof HttpError && error.status === 400) throw new FormError(error.data as Partial<Record<"name" | "email", string>>);
        throw error;
      }
      void router.navigate("/dashboard/users");
    },
  });

  return () => html`
    <form @submit=${editor.submit} novalidate>
      <div class="field">
        <label for="name">Name</label>
        <input id="name" aria-describedby="name-error" bind:value=${editor.field("name")}>
        <p id="name-error" class="problem">${editor.errors.name}</p>
      </div>
      <div class="field">
        <label for="email">Email</label>
        <input id="email" type="email" aria-describedby="email-error" bind:value=${editor.field("email")}>
        <p id="email-error" class="problem">${editor.errors.email}</p>
      </div>
      <p><label><input type="checkbox" bind:checked=${editor.field("active")}> Active</label></p>
      <div role="alert">
        ${when(editor.error, (error) => html`
          <p class="problem">${error instanceof HttpError && error.status === 403 ? "You are not allowed to change this user." : "Saving failed. Your changes are still here; try again."}</p>
        `)}
      </div>
      <p class="row">
        <button disabled=${editor.submitting}>${editor.submitting ? "Saving…" : "Save"}</button>
        <button type="button" disabled=${!editor.dirty || editor.submitting} @click=${editor.reset}>Reset</button>
        <a href="/dashboard/users">Cancel</a>
      </p>
    </form>
  `;
});

export const EditUser = component((props: RouteProps<"users/:id/edit">) => {
  const user = resource(({ signal }) => http.get<User>(`/users/${encodeURIComponent(props.params.id)}`, { signal }));
  effect(() => {
    document.title = "Edit user";
  });

  return () => html`
    <h1>Edit user</h1>
    ${user.pending
      ? html`<p role="status">Loading…</p>`
      : user.data
        ? UserForm({ user: user.data })
        : html`<p class="problem" role="alert">This user could not be loaded.</p><button @click=${user.reload}>Retry</button>`}
  `;
});
