import { store } from "axiomjs";

export type Task = { id: string; title: string; done: boolean };

/** Each call creates independent task data. IDs come from the caller, so actions can be replayed. */
export const createTodos = () =>
  store({
    name: "todos",
    state: {
      tasks: [
        { id: "t1", title: "Write tests", done: false },
        { id: "t2", title: "Read docs", done: true },
      ] as Task[],
    },
    actions: {
      add(draft, id: string, title: string) {
        if (!title.trim() || draft.tasks.some((task) => task.id === id)) return;
        draft.tasks.push({ id, title: title.trim(), done: false });
      },
      toggle(draft, id: string) {
        const task = draft.tasks.find((task) => task.id === id);
        if (task) task.done = !task.done;
      },
      remove(draft, id: string) {
        draft.tasks = draft.tasks.filter((task) => task.id !== id);
      },
    },
  });

export type Todos = ReturnType<typeof createTodos>;
