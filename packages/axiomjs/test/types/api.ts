/**
 * Checked by `npm run typecheck`, never executed. Each @ts-expect-error fails
 * the check if the mistake below it stops being an error.
 */
import { bind, component, computed, createRouter, each, form, html, mount, resource, snapshot, state, store, when, type RouteProps } from "axiomjs";

// Component inputs
const Counter = component((props: { label: string; step?: number }) => () => html`${props.label}`);
const Plain = component(() => () => html``);
Counter({ label: "a" });
Counter({ label: "a", step: 2 });
Plain();
Plain({});
mount(Plain, document.body);
mount(Counter({ label: "a" }), document.querySelector("#app"));
// @ts-expect-error a required input is missing
Counter({});
// @ts-expect-error inputs are required
Counter();
// @ts-expect-error wrong type
Counter({ label: 1 });
// @ts-expect-error unknown input
Counter({ label: "a", colour: "red" });
// @ts-expect-error a component with required inputs cannot be mounted without them
mount(Counter, document.body);
// @ts-expect-error inputs are read-only
component<{ n: number }>((props) => () => html`${props.n++}`);
// @ts-expect-error setup returns a render function
component(() => html``);

// State and computed
const s = state({ n: 1, user: { name: "a" } });
s.user.name = "b";
// @ts-expect-error wrong type
s.n = "1";
const double = computed(() => s.n * 2);
double.value.toFixed();
// @ts-expect-error derived values are read-only
double.value = 1;

// Stores
const cart = store({
  state: { lines: [] as { id: string; quantity: number }[], open: false },
  actions: {
    add(draft, id: string, quantity = 1) {
      draft.lines.push({ id, quantity });
    },
    clear(draft) {
      draft.lines = [];
    },
    broken(draft) {
      // @ts-expect-error unknown state
      draft.missing = 1;
    },
  },
});
cart.add("a");
cart.add("a", 2);
cart.clear();
cart.lines[0]?.id.toUpperCase();
snapshot(cart).lines[0]?.quantity.toFixed();
// @ts-expect-error wrong payload
cart.add(1);
// @ts-expect-error missing payload
cart.add();
// @ts-expect-error unknown action
cart.remove("a");
// @ts-expect-error committed state is read-only
cart.open = true;
// @ts-expect-error nested state is read-only
cart.lines[0]!.quantity = 2;
// @ts-expect-error arrays in a store cannot be changed
cart.lines.push({ id: "a", quantity: 1 });

// Bindings, lists and conditions
bind(s, "n").set(2);
bind(() => cart.open, (open) => open.valueOf());
// @ts-expect-error unknown property
bind(s, "missing");
// @ts-expect-error wrong type
bind(s, "n").set("2");
each(cart.lines, (line) => line.id, (line, index) => html`${line.quantity * index}`);
// @ts-expect-error unknown property of the item
each(cart.lines, (line) => line.key, () => null);
when(s.user as { name: string } | null, (user) => user.name);

// Resources
const products = resource(async () => [{ id: 1 }]);
products.data?.[0]?.id.toFixed();
// @ts-expect-error may still be undefined
products.data[0];
// @ts-expect-error read-only
products.data = [];

// Forms
const profile = form({
  initial: { name: "", age: null as number | null },
  validate: (values) => ({ name: values.name ? undefined : "Required" }),
  submit: (values) => values.age?.toFixed(),
});
profile.errors.name?.length;
profile.errors.form?.length;
bind(profile.values, "age").set(3);
profile.field("name").set("a");
// @ts-expect-error unknown field
profile.field("email");
// @ts-expect-error unknown field
profile.errors.email;

// Routes
const User = component((props: RouteProps<"/users/:id/posts/:post">) => () => html`${props.params.id}${props.params.post}${props.query.tab}`);
createRouter({ routes: [{ path: "/users/:id/posts/:post", component: User }] });
component((props: RouteProps<"/users/:id">) => () => {
  // @ts-expect-error not a parameter of this path
  return props.params.name;
});
// @ts-expect-error a guard returns a decision
createRouter({ routes: [{ path: "/", component: Plain, guard: () => "yes" }] });
