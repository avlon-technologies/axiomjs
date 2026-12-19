import { component, html } from "axiomjs";
import { Counter } from "./Counter";

export default component(() => () => html`
  <main>
    <h1>Counters</h1>
    ${Counter({ label: "A" })}
    ${Counter({ label: "B" })}
  </main>
`);
