import { component, computed, html, state } from "axiomjs";

export const Counter = component((props: { label: string }) => {
  const count = state({ value: 0 });
  const doubled = computed(() => count.value * 2);

  return () => html`
    <section aria-label="Counter ${props.label}">
      <h2>${props.label}: ${count.value}</h2>
      <p>Double: ${doubled.value}</p>
      <button @click=${() => count.value++}>Increment</button>
      <button @click=${() => count.value--}>Decrement</button>
      <button @click=${() => (count.value = 0)}>Reset</button>
    </section>
  `;
});
