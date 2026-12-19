// Measures minified, gzip-compressed production sizes of the built package.
// Fails when the core exceeds its established budget or gains a dependency.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import { build, version } from "esbuild";

const CORE = "component, html, state, computed, effect, onCleanup, bind, when, each, mount, settled";
const CORE_BUDGET = 10_000;
const TOOLKIT_BUDGET = 20_000;

const gzip = (bytes) => gzipSync(bytes, { level: 9 }).length;

async function measure(code) {
  const result = await build({
    stdin: { contents: code, resolveDir: process.cwd() },
    bundle: true,
    minify: true,
    format: "esm",
    target: "es2022",
    write: false,
    metafile: true,
  });
  const { contents } = result.outputFiles[0];
  const [output] = Object.values(result.metafile.outputs);
  const inputs = Object.entries(output.inputs).filter(([path, { bytesInOutput }]) => path !== "<stdin>" && bytesInOutput > 0).map(([path]) => path);
  return { minified: contents.length, gzip: gzip(contents), inputs };
}

const core = await measure(`export { ${CORE} } from "axiomjs"`);
const row = (name, size, note = "") => console.log(`${name.padEnd(34)}${String(size.minified).padStart(9)}${String(size.gzip).padStart(9)}  ${note}`);

console.log(`esbuild ${version}, --minify --target=es2022, gzip level 9, Node ${process.version}\n`);
console.log(`${"Bundle".padEnd(34)}${"minified".padStart(9)}${"gzip".padStart(9)}`);
row("Core", core, `budget ${CORE_BUDGET}`);
const modules = {
  "+ store": "store, snapshot, observe, restore",
  "+ store + persist": "store, snapshot, observe, restore, persist",
  "+ router": "createRouter",
  "+ form": "form, FormError",
  "+ resource": "resource",
  "+ http": "createHttp, HttpError",
};
for (const [name, names] of Object.entries(modules)) {
  const size = await measure(`export { ${CORE}, ${names} } from "axiomjs"`);
  row(`Core ${name}`, size, `adds ${size.gzip - core.gzip}`);
}
const toolkit = await measure(`export { ${CORE}, ${["+ store", "+ router", "+ form", "+ resource", "+ http"].map((key) => modules[key]).join(", ")} } from "axiomjs"`);
row("Toolkit (all except persist)", toolkit, `proposed budget ${TOOLKIT_BUDGET}`);
const everything = await measure(`export * from "axiomjs"`);
row("Everything in axiomjs", everything);
const devtools = await measure(`export * from "axiomjs"; export * from "axiomjs/devtools"`);
row("Everything + axiomjs/devtools", devtools, `adds ${devtools.gzip - everything.gzip}`);

console.log("\nReference applications (dist, JavaScript only)");
for (const name of readdirSync("examples").filter((name) => name !== "kit")) {
  const assets = `examples/${name}/dist/assets`;
  if (!statSync(assets, { throwIfNoEntry: false })) {
    console.log(`${name.padEnd(34)} not built`);
    continue;
  }
  const scripts = readdirSync(assets).filter((file) => file.endsWith(".js")).map((file) => readFileSync(`${assets}/${file}`));
  const all = Buffer.concat(scripts);
  row(name, { minified: all.length, gzip: gzip(all) });
}

const problems = [];
const manifest = createRequire(import.meta.url)("../packages/axiomjs/package.json");
if (manifest.dependencies || manifest.peerDependencies || manifest.optionalDependencies) problems.push("axiomjs declares runtime dependencies");
const foreign = devtools.inputs.filter((path) => !path.startsWith("packages/axiomjs/dist/"));
if (foreign.length) problems.push(`bundle includes foreign modules: ${foreign.join(", ")}`);
const optional = core.inputs.filter((path) => /(store|persist|router|form|resource|http|devtools)\.js$/.test(path));
if (optional.length) problems.push(`core bundle contains optional modules: ${optional.join(", ")}`);
if (core.gzip >= CORE_BUDGET) problems.push(`core is ${core.gzip} bytes, over its budget of ${CORE_BUDGET}`);
console.log(`\nThird-party runtime modules: ${foreign.length}`);
if (problems.length) {
  console.error(`\nFAILED: ${problems.join("; ")}`);
  process.exit(1);
}
console.log("All size and dependency checks passed.");
