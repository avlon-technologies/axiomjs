// Compares AxiomJS with hand-written DOM code in headless Chromium.
// Workload: a table of 1,000 rows, each with two click handlers. Run alone.
import { cpus, totalmem, release } from "node:os";
import { createServer } from "node:http";
import { build } from "esbuild";
import { chromium } from "@playwright/test";

const { outputFiles } = await build({ entryPoints: ["scripts/bench-page.ts"], bundle: true, minify: true, format: "esm", target: "es2022", write: false });
const server = createServer((request, response) => {
  // Cross-origin isolation allows precise timers and memory measurement.
  response.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  response.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  const script = request.url === "/page.js";
  response.setHeader("Content-Type", script ? "text/javascript" : "text/html");
  response.end(script ? outputFiles[0].text : '<!doctype html><div id="host"></div><script type="module" src="/page.js"></script>');
});
await new Promise((done) => server.listen(0, done));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ channel: "chromium", args: ["--js-flags=--expose-gc", "--enable-precise-memory-info", "--site-per-process", "--enable-blink-features=ForceEagerMeasureMemory"] });

const ROUNDS = process.argv.includes("--memory") ? 1 : 15;
const WARMUP = ROUNDS > 1 ? 5 : 0;
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

/** One page per implementation, alternating, so that neither benefits from the other's warm-up. */
async function open(kind) {
  const page = await browser.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.bench);
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  const heap = async () => {
    for (let i = 0; i < 3; i++) await session.send("HeapProfiler.collectGarbage");
    const { metrics } = await session.send("Performance.getMetrics");
    const value = (name) => metrics.find((metric) => metric.name === name).value;
    return { js: value("JSHeapUsedSize"), nodes: value("Nodes"), listeners: value("JSEventListeners") };
  };
  /** The number of live objects of all kinds, which unlike bytes does not depend on spare capacity. */
  const objects = async () => {
    const chunks = [];
    const collect = ({ chunk }) => chunks.push(chunk);
    session.on("HeapProfiler.addHeapSnapshotChunk", collect);
    await session.send("HeapProfiler.takeHeapSnapshot");
    session.off("HeapProfiler.addHeapSnapshotChunk", collect);
    return JSON.parse(chunks.join("")).snapshot.node_count;
  };
  /** Includes DOM memory, unlike the JavaScript heap. */
  const total = () => page.evaluate(async () => (await performance.measureUserAgentSpecificMemory()).bytes);
  return { page, kind, heap, total, objects };
}

const pages = [await open("manual"), await open("axiom")];
const operations = await pages[0].page.evaluate(() => window.bench.operations);
const times = { manual: {}, axiom: {} };
for (let round = -WARMUP; round < ROUNDS; round++) {
  for (const { page, kind } of round % 2 ? pages : [...pages].reverse()) {
    await page.bringToFront();
    const result = await page.evaluate((kind) => window.bench.run(kind), kind);
    if (round >= 0) for (const [name, time] of Object.entries(result)) (times[kind][name] ??= []).push(time);
  }
}

console.log(`Chromium ${browser.version()}, Windows/OS ${release()}, ${cpus()[0].model.trim()}, ${Math.round(totalmem() / 2 ** 30)} GB`);
console.log(`Median of ${ROUNDS} rounds after ${WARMUP} warm-up rounds; milliseconds of script, style and layout\n`);
console.log(`${"operation".padEnd(24)}${"manual".padStart(9)}${"axiom".padStart(9)}${"ratio".padStart(8)}`);
let manualTotal = 0;
let axiomTotal = 0;
for (const name of operations) {
  const manual = median(times.manual[name]);
  const axiom = median(times.axiom[name]);
  manualTotal += manual;
  axiomTotal += axiom;
  console.log(`${name.padEnd(24)}${manual.toFixed(2).padStart(9)}${axiom.toFixed(2).padStart(9)}${(axiom / manual).toFixed(2).padStart(8)}`);
}
console.log(`${"whole workload".padEnd(24)}${manualTotal.toFixed(2).padStart(9)}${axiomTotal.toFixed(2).padStart(9)}${(axiomTotal / manualTotal).toFixed(2).padStart(8)}  proposed budget 1.25`);

console.log("\nMemory added by 1,000 mounted interactive rows (KB)");
const memory = {};
for (const kind of ["manual", "axiom"]) {
  const { page, heap, total } = await open(kind);
  await page.evaluate((kind) => window.bench.mount(kind, 0), kind);
  const empty = { ...(await heap()), total: await total() };
  await page.evaluate(() => window.bench.fill(1000));
  const full = { ...(await heap()), total: await total() };
  memory[kind] = { total: full.total - empty.total, js: full.js - empty.js };
  await page.close();
}
const kb = (bytes) => (bytes / 1024).toFixed(0).padStart(9);
console.log(`${"total, with DOM".padEnd(24)}${kb(memory.manual.total)}${kb(memory.axiom.total)}${(memory.axiom.total / memory.manual.total).toFixed(2).padStart(8)}  proposed budget 1.5`);
console.log(`${"JavaScript heap".padEnd(24)}${kb(memory.manual.js)}${kb(memory.axiom.js)}${(memory.axiom.js / memory.manual.js).toFixed(2).padStart(8)}`);

console.log("\nRetained after repeated mount/unmount of 1,000 rows with a store, effects and bindings");
const { page, heap, objects } = await open("axiom");
const cycles = async (count) => page.evaluate((count) => window.bench.cycle(count), count);
await cycles(20);
let before = { ...(await heap()), objects: await objects() };
for (const count of [50, 100, 200]) {
  await cycles(count);
  const now = { ...(await heap()), objects: await objects() };
  console.log(`${String(count).padStart(3)} more cycles: objects ${now.objects - before.objects}, DOM nodes ${now.nodes - before.nodes}, listeners ${now.listeners - before.listeners}, heap ${((now.js - before.js) / 1024).toFixed(0)} KB`);
  before = now;
}
await browser.close();
server.close();
