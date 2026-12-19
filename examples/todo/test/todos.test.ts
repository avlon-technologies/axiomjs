import { expect, it } from "vitest";
import { createTodos } from "../src/todos";

const titles = (todos: ReturnType<typeof createTodos>) => todos.tasks.map((task) => task.title);

it("adds trimmed titles, and ignores blank titles and known IDs", () => {
  const todos = createTodos();
  todos.add("t3", "  Ship Axiom ");
  todos.add("t3", "Again");
  todos.add("t4", "   ");
  expect(titles(todos)).toEqual(["Write tests", "Read docs", "Ship Axiom"]);
});

it("toggles and removes by ID", () => {
  const todos = createTodos();
  todos.toggle("t1");
  todos.toggle("unknown");
  todos.remove("t2");
  expect(todos.tasks).toEqual([{ id: "t1", title: "Write tests", done: true }]);
});

it("creates independent stores", () => {
  const first = createTodos();
  const second = createTodos();
  first.remove("t1");
  expect(titles(second)).toEqual(["Write tests", "Read docs"]);
});
