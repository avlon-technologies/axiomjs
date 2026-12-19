import { component, each, html, mount } from "axiomjs";
import { createHistory, type History } from "axiomjs/devtools";

const HistoryPanel = component<{ name: string; history: History }>(function HistoryPanel({ name, history }) {
  return () => html`
    <section class="history" aria-label="${name} history">
      <h2>${name} history</h2>
      <ol>
        ${each(history.entries, (entry) => entry.id, (entry) => html`
          <li>
            <code>${entry.action}(${entry.args.map((arg) => JSON.stringify(arg) ?? "undefined").join(", ")})</code> ${entry.outcome}
            <button aria-label="Restore the state after ${entry.action} ${entry.id}" @click=${() => history.restore(entry.id)}>Restore</button>
          </li>
        `)}
      </ol>
    </section>
  `;
});

/** Shows the recent actions of some stores below the application. */
export function showHistory(stores: Record<string, object>, redact: string[] = []): void {
  for (const [name, store] of Object.entries(stores)) {
    const host = document.createElement("aside");
    document.body.append(host);
    mount(HistoryPanel({ name, history: createHistory(store, { redact }) }), host);
  }
}
