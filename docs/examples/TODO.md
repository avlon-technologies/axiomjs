# Reference application: Todo

[Use cases](../USE-CASES.md) · UC02 · Foundation

## User outcome

The user adds tasks, marks them complete, deletes them and switches between All, Active and Completed. A separate summary component always agrees with the list. The filter is local UI state; task data is shared state.

Initial fixtures: "Write tests" incomplete; "Read docs" complete. Empty or whitespace-only titles are rejected. Use stable task IDs supplied before action dispatch, so action replay does not depend on random generation.

## Illustrative developer experience

```ts
import { component, store, state, computed, html, each, bind } from "axiomjs";

type Task = { id: string; title: string; done: boolean };
const todos = store({
  state: { tasks: [
    { id: "t1", title: "Write tests", done: false },
    { id: "t2", title: "Read docs", done: true }
  ] as Task[] },
  actions: {
    add(draft, id: string, title: string) {
      if (!title.trim() || draft.tasks.some(t => t.id === id)) return;
      draft.tasks.push({ id, title: title.trim(), done: false });
    },
    toggle(draft, id: string) {
      const task = draft.tasks.find(t => t.id === id);
      if (task) task.done = !task.done;
    },
    remove(draft, id: string) {
      draft.tasks = draft.tasks.filter(t => t.id !== id);
    }
  }
});

const TaskSummary = component(() => () => html`
  <p>${todos.tasks.filter(t => !t.done).length} active</p>
`);

const App = component(() => {
  const ui = state({ title: "", filter: "all" });
  const visible = computed(() => todos.tasks.filter(t =>
    ui.filter === "all" || t.done === (ui.filter === "completed")
  ));
  function add(event: SubmitEvent) {
    event.preventDefault();
    if (!ui.title.trim()) return;
    todos.add(crypto.randomUUID(), ui.title);
    ui.title = "";
  }

  return () => html`
    <form @submit=${add}>
      <label for="title">New task</label>
      <input id="title" bind:value=${bind(ui, "title")} />
      <button>Add</button>
    </form>
    ${each(["all", "active", "completed"], f => f, f => html`
      <button aria-pressed=${ui.filter === f}
        @click=${() => { ui.filter = f; }}>${f}</button>
    `)}
    <ul>${each(visible.value, task => task.id, task => html`
      <li>
        <label><input type="checkbox" .checked=${task.done}
          @change=${() => todos.toggle(task.id)} /> ${task.title}</label>
        <button aria-label=${"Remove " + task.title}
          @click=${() => todos.remove(task.id)}>Remove</button>
      </li>
    `)} </ul>
    ${TaskSummary({})}
  `;
});
```

## Acceptance

- Initial UI: two tasks, one active. Add "Ship Axiom" => three tasks, two active, named add action.
- Toggle new task => one active, history shows toggle. Completed filter shows "Read docs" and "Ship Axiom".
- Remove "Read docs"; only "Ship Axiom" remains completed. Switch All; two total.
- Blank input adds nothing. Unknown removal/toggle IDs do not corrupt state.
- Direct nested mutation is prevented; historical state remains unchanged.
- Filter changes do not create shared-store actions. List identity and input focus are retained where keys persist.
- Optional persistence/replay extension: reload restores explicitly persisted tasks; replay recorded deterministic actions in isolation without external effects. Mark this advanced extension separately.

The implementation should use accessible controls and actual delivered API syntax; illustrative application code is not an implementation template.
