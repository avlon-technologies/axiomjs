import { userEvent } from "vitest/browser";
import { expect, it, vi } from "vitest";
import { component, html } from "axiomjs";
import { App } from "../../../../examples/todo/src/App";
import { createTodos } from "../../../../examples/todo/src/todos";
import { render } from "./helpers";

it("runs the same application in two hosts with isolated state, errors and cleanup", async () => {
  const stores = [createTodos(), createTodos()] as const;
  const first = render(App({ todos: stores[0] }));
  const second = render(App({ todos: stores[1] }));

  await userEvent.type(first.find("#title"), "Only here{Enter}");
  first.all("button").find((button) => button.textContent === "Active")!.click();
  await vi.waitFor(() => expect(first.all("li").map((item) => item.querySelector("label")!.textContent!.trim())).toEqual(["Write tests", "Only here"]));
  expect(second.all("li")).toHaveLength(2);
  expect(second.find("[aria-pressed=true]").textContent).toBe("All");

  const failing = render(component(() => () => html`<button @click=${() => { throw new Error("broken"); }}>x</button>`));
  failing.find("button").click();
  expect([failing.errors.length, first.errors, second.errors]).toEqual([1, [], []]);

  first.dispose();
  stores[0].remove("t1");
  stores[1].toggle("t1");
  await vi.waitFor(() => expect(second.find("[role=status]").textContent).toBe("0 active of 2"));
  expect(first.host.childNodes).toHaveLength(0);
});
