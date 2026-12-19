import { userEvent } from "vitest/browser";
import { expect, it, vi } from "vitest";
import { component, form, html, resource, settled, state, when } from "axiomjs";
import { render } from "./helpers";

it("is usable by keyboard, with accessible error messages", async () => {
  const submit = vi.fn();
  const Profile = component(() => {
    const profile = form({
      initial: { name: "", email: "" },
      validate: (values) => ({ name: values.name ? undefined : "Name is required", email: values.email.includes("@") ? undefined : "Enter an email address" }),
      submit,
    });
    return () => html`
      <form @submit=${profile.submit} novalidate>
        <input id="name" aria-describedby="name-error" bind:value=${profile.field("name")}>
        <p id="name-error">${profile.errors.name}</p>
        <input id="email" aria-describedby="email-error" bind:value=${profile.field("email")}>
        <p id="email-error">${profile.errors.email}</p>
        <button>Save</button>
        <button type="button" id="reset" @click=${profile.reset}>Reset</button>
        <output>${profile.submitted && "Saved"}</output>
      </form>
    `;
  });
  const { find } = render(Profile);
  const name = find<HTMLInputElement>("#name");
  name.focus();
  expect(name.getAttribute("aria-invalid")).toBe("false");
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() => expect(find("#name-error").textContent).toBe("Name is required"));
  expect(name.getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(name);
  expect(submit).not.toHaveBeenCalled();
  await userEvent.keyboard("Ann{Enter}");
  await vi.waitFor(() => expect(document.activeElement).toBe(find("#email")));
  expect(name.getAttribute("aria-invalid")).toBe("false");
  await userEvent.keyboard("ann@example.test{Enter}");
  await vi.waitFor(() => expect(find("output").textContent).toBe("Saved"));
  expect(submit.mock.calls.map(([values]) => values)).toEqual([{ name: "Ann", email: "ann@example.test" }]);
  find("#reset").click();
  await settled();
  expect([name.value, find("output").textContent, find("#name-error").textContent]).toEqual(["", "", ""]);
});

it("shows a message after leaving a field", async () => {
  const f = form({ initial: { name: "" }, validate: (v) => ({ name: v.name ? undefined : "Required" }), submit: () => {} });
  const { find } = render(component(() => () => html`<input bind:value=${f.field("name")}><p>${f.errors.name}</p>`));
  find("input").focus();
  await settled();
  expect(find("p").textContent).toBe("");
  find("input").blur();
  await settled();
  expect(find("p").textContent).toBe("Required");
});

it("does not lose a click to a message that appears when the field is left", async () => {
  const submit = vi.fn();
  const f = form({ initial: { name: "" }, validate: (v) => ({ name: v.name ? undefined : "Required" }), submit });
  const { find } = render(component(() => () => html`
    <form @submit=${f.submit} novalidate>
      <input bind:value=${f.field("name")}>
      <p style=${f.errors.name ? "height: 200px" : "height: 0"}>${f.errors.name}</p>
      <button>Save</button>
    </form>
  `));
  find("input").focus();
  await userEvent.click(find("button"));
  await vi.waitFor(() => expect(f.errors.name).toBe("Required"));
  // Only a submission attempt moves focus back to the invalid field.
  await vi.waitFor(() => expect(document.activeElement).toBe(find("input")));
  expect(submit).not.toHaveBeenCalled();
});

it("aborts a pending resource when its component is removed", async () => {
  const s = state({ show: true });
  let signal!: AbortSignal;
  let finish!: (value: string) => void;
  const Loader = component(() => {
    const r = resource<string>((context) => {
      signal = context.signal;
      return new Promise((resolve) => (finish = resolve));
    });
    return () => html`${r.pending ? "Loading" : r.data}`;
  });
  const { text, errors } = render(component(() => () => when(s.show, () => Loader(), () => "gone")));
  expect(text()).toBe("Loading");
  s.show = false;
  await settled();
  expect(signal.aborted).toBe(true);
  finish("late");
  await settled();
  expect([text(), errors]).toEqual(["gone", []]);
});
