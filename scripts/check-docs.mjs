// Type-checks the TypeScript examples in the documentation that import axiomjs.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const files = ["README.md", "VISION.md", ...readdirSync("docs", { recursive: true }).filter((name) => name.endsWith(".md")).map((name) => `docs/${name.replaceAll("\\", "/")}`)];
const out = ".docs-check";
rmSync(out, { recursive: true, force: true });
mkdirSync(out);

/** Names that examples take from their surrounding application. */
for (const name of ["App", "Home", "Product", "NotFound"]) {
  writeFileSync(`${out}/${name}.ts`, `import { component, html } from "axiomjs";\nexport default component(() => () => html\`\`);\n`);
}
writeFileSync(
  `${out}/counter.ts`,
  `import { store } from "axiomjs";\nexport const counter = store({ state: { count: 0 }, actions: { increment(draft) { draft.count++; }, decrement(draft) { draft.count--; } } });\n`,
);
writeFileSync(
  `${out}/cart.ts`,
  `import { store } from "axiomjs";\nexport const cart = store({ name: "cart", state: { lines: [] as string[] }, actions: { clear(draft) { draft.lines = []; } } });\n`,
);
writeFileSync(`${out}/context.d.ts`, "declare function saveProfile(values: { name: string; email: string }): Promise<void>;\n");

let count = 0;
for (const file of files) {
  const text = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  for (const { 1: code, index } of text.matchAll(/```(?:ts|typescript)\n([\s\S]*?)```/g)) {
    if (!/from "axiom(js)?(\/\w+)?"/.test(code)) continue;
    const line = text.slice(0, index).split("\n").length + 1;
    writeFileSync(`${out}/${file.replace(/[/.]/g, "-")}-line-${line}.ts`, code);
    count++;
  }
}
writeFileSync(`${out}/tsconfig.json`, JSON.stringify({ extends: "../tsconfig.base.json", compilerOptions: { noUnusedLocals: false, types: [] }, include: ["./*.ts"] }));
const { status } = spawnSync("npx", ["tsc", "-p", out], { stdio: "inherit", shell: true });
if (!status) rmSync(out, { recursive: true, force: true });
console.log(status ? `Documentation examples failed. They are in ${out}, named by file and line.` : `${count} documentation examples type-check.`);
process.exit(status ?? 1);
