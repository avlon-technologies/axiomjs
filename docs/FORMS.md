# Forms

[Product requirements](PRODUCT-REQUIREMENTS.md) · P07 · Complete initial product

## Outcome

Developers build accessible forms with typed values, validation and submission lifecycle using native inputs. The framework handles common state transitions without turning simple forms into a complex subsystem.

## Example

```ts
import { component, html, form, bind } from "axiomjs";

const ProfileForm = component(() => {
  const profile = form({
    initial: { name: "", email: "" },
    validate(values) {
      return {
        name: values.name.trim() ? undefined : "Name is required",
        email: /^\S+@\S+\.\S+$/.test(values.email)
          ? undefined : "Enter an email address"
      };
    },
    async submit(values) {
      await saveProfile(values);
    }
  });

  return () => html`
    <form @submit=${profile.submit}>
      <label for="name">Name</label>
      <input id="name" bind:value=${bind(profile.values, "name")} />
      ${profile.errors.name}
      <label for="email">Email</label>
      <input id="email" type="email" bind:value=${bind(profile.values, "email")} />
      ${profile.errors.email}
      <button type="submit" ?disabled=${profile.submitting}>Save</button>
    </form>
  `;
});
```

Example assumes an application-provided saveProfile function. Delivered examples must associate validation messages with inputs via accessible descriptions and invalid-state attributes.

## Requirements

- Typed local values, initial/default values, dirty/pristine and touched status, per-field and form-level validation, reset, and submission state.
- Support native text, password, numeric, checkbox, radio, select and textarea controls; document parsing and empty-value semantics.
- Validation can evaluate multiple fields together. Support asynchronous validation with stale-result protection; validation timing is explicit and configurable within sensible defaults.
- Invalid submission does not invoke a success handler; errors are available for accessible rendering. Flow supports native submit/Enter key, focus and label semantics.
- Submission exposes pending, failure and success. Duplicate submissions are prevented or explicitly opted into. Server validation errors can be mapped to fields or the form.
- Values remain available after failure for retry. Reset restores documented initial state and clears associated errors/touched/dirty state.
- Component removal cancels or ignores outstanding validation/submission UI results. A client abort does not imply a server operation was rolled back.
- Never treat client-side validation as security; server-side validation remains necessary.

## Acceptance scenarios

- Submit empty form; validation appears, no request occurs.
- Fill valid values; submit once, see pending, then success.
- Simulate server validation error; retain values and show field error.
- Attempt rapid double submit; only one in-flight request by default.
- Async validation for an older value resolves late; it does not replace the latest result.
- Reset a dirty form; values and status return to initial state.
- Keyboard-only user can complete and submit the form and identify invalid fields.

## Non-goals

A widget library, schema language, automatic server validation, or automatic persistence of form contents.
