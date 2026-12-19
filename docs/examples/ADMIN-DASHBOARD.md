# Reference application: Admin dashboard

[Use cases](../USE-CASES.md) · UC04 · Complete initial product

## User outcome

A user can navigate a persistent dashboard layout, see a mock administrative record list, edit a record using a validated form and respond to API failure. Navigation distinguishes users with and without an editing permission.

This is a demonstrator; authorization is enforced by the mock HTTP service independently of any client route guard. There is no real identity provider or production administrative data.

## Routes and fixtures

- /dashboard — summary counts.
- /dashboard/users — list of mock users.
- /dashboard/users/:id/edit — edit form, allowed only when mock permission permits.
- /sign-in — simulated sign-in or permission selection.
- Unknown route — not-found.

Mock initial records: u1 Alex, alex@example.test, active; u2 Sam, sam@example.test, inactive. GET /api/users returns list; GET /api/users/:id returns one record; PUT /api/users/:id validates input and returns updated record, 400 validation, 403 forbidden or simulated 500. A mock authenticated role is set explicitly in the test fixture.

## Illustrative developer experience

```ts
const session = store({
  state: { canEditUsers: false },
  actions: {
    setPermission(draft, allowed: boolean) {
      draft.canEditUsers = allowed;
    }
  }
});

// Route declaration, illustrative.
const editRoute = {
  path: "users/:id/edit",
  component: EditUser,
  guard: () => session.canEditUsers || { redirect: "/sign-in" }
};
```

```ts
// In the edit component, starting with a loaded original record:
const editor = form({
  initial: { name: original.name, email: original.email, active: original.active },
  validate(values) {
    return {
      name: values.name.trim() ? undefined : "Required",
      email: values.email.includes("@") ? undefined : "Invalid email"
    };
  },
  async submit(values) {
    await saveUser(original.id, values);
    // Refresh or update the shared record list after successful response.
  }
});
```

The actual form must display associated field errors, pending and failure states, a reset/cancel path, and update list/summary state only on a confirmed success. Form drafts are local; shared list state changes through explicit actions.

## Acceptance

1. Initially dashboard shows two users, one active. Navigate list↔summary; layout identity persists.
2. Without permission, direct edit navigation is denied/redirected. A direct mock API write also returns 403, independent of client routing.
3. With permission, edit u2. Clear name and submit: client validation prevents request. Restore name and set active.
4. Submit valid edit: pending displayed, duplicate rapid submits suppressed, mock response success; list displays changed u2 and summary shows two active.
5. Simulate 400 field validation: display field error and preserve edits. Simulate 500: preserve draft and allow explicit retry.
6. Reset restores initial form values. Navigating away cleans up request/effect; late response cannot update disposed form. Server outcome is handled by a subsequent refresh when necessary.
7. Back/forward and direct edit deep links work according to current permission. Keyboard can navigate and submit forms.
8. Diagnostics identify record-state actions and errors without exposing secrets. Application has no dependency on a third-party frontend router, form or state management library.
