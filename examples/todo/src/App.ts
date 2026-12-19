import { bind, component, computed, each, html, state, when } from "axiomjs";
import type { Todos } from "./todos";

const filters = ["All", "Active", "Completed"] as const;
type Filter = (typeof filters)[number];

const TaskSummary = component(({ todos }: { todos: Todos }) => () => html`
  <p role="status">${todos.tasks.filter((task) => !task.done).length} active of ${todos.tasks.length}</p>
`);

export const App = component(({ todos }: { todos: Todos }) => {
  const ui = state({ title: "", filter: "All" as Filter });
  const visible = computed(() => todos.tasks.filter((task) => ui.filter === "All" || task.done === (ui.filter === "Completed")));

  function add(event: SubmitEvent) {
    event.preventDefault();
    if (!ui.title.trim()) return;
    todos.add(crypto.randomUUID(), ui.title);
    ui.title = "";
  }

  return () => html`
    <main>
      <h1>Tasks</h1>
      <form class="inline" @submit=${add}>
        <label for="title">New task</label>
        <input id="title" autocomplete="off" bind:value=${bind(ui, "title")}>
        <button>Add</button>
      </form>
      <p class="row" role="group" aria-label="Show">
        ${each(filters, (filter) => filter, (filter) => html`
          <button aria-pressed=${ui.filter === filter} @click=${() => (ui.filter = filter)}>${filter}</button>
        `)}
      </p>
      <ul class="plain">
        ${each(visible.value, (task) => task.id, (task) => html`
          <li>
            <label class="grow">
              <input type="checkbox" .checked=${task.done} @change=${() => todos.toggle(task.id)}>
              ${task.title}
            </label>
            <button aria-label="Remove ${task.title}" @click=${() => todos.remove(task.id)}>Remove</button>
          </li>
        `)}
      </ul>
      ${when(!visible.value.length, () => html`<p>No tasks here.</p>`)}
      ${TaskSummary({ todos })}
    </main>
  `;
});
