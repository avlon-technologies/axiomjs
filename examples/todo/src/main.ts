import "example-kit/style.css";
import { mount, persist } from "axiomjs";
import { App } from "./App";
import { createTodos, type Task } from "./todos";

const todos = createTodos();

persist(todos, {
  key: "axiom-todos",
  include: ["tasks"],
  validate: (saved: { tasks: Task[] }) => saved.tasks.every((task) => typeof task.id === "string" && typeof task.title === "string" && typeof task.done === "boolean"),
});

mount(App({ todos }), document.querySelector("#app"));

// Open the page with ?devtools to see, and restore, each recorded action.
if (new URLSearchParams(location.search).has("devtools")) {
  void import("example-kit/devtools").then(({ showHistory }) => showHistory({ Todos: todos }));
}
