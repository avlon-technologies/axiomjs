import { component, effect, form, html, when, type RouteProps } from "axiomjs";
import { http, type Role } from "./api";
import { router } from "./router";
import { session } from "./session";

/** A simulated sign-in that only chooses a permission. */
export const SignIn = component((props: RouteProps) => {
  effect(() => {
    document.title = "Sign in";
  });
  const signIn = form({
    initial: { role: "viewer" as Role },
    async submit(values, { signal }) {
      session.signIn(await http.post<{ token: string; canEditUsers: boolean }>("/session", values, { signal }));
      void router.navigate(props.query.next ?? "/dashboard");
    },
  });

  return () => html`
    <main>
      <h1>Sign in</h1>
      <form @submit=${signIn.submit}>
        <fieldset>
          <legend>Continue as</legend>
          <label><input type="radio" name="role" value="viewer" bind:group=${signIn.field("role")}> Viewer</label>
          <label><input type="radio" name="role" value="editor" bind:group=${signIn.field("role")}> Editor, who can change users</label>
        </fieldset>
        ${when(signIn.error, () => html`<p class="problem" role="alert">Sign-in failed. Try again.</p>`)}
        <p class="row"><button disabled=${signIn.submitting}>Sign in</button> <a href="/dashboard">Back to the dashboard</a></p>
      </form>
    </main>
  `;
});
