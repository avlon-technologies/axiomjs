// Combines the JSON reports of Vitest and Playwright into test-results/junit.xml, the form in which
// `continuum conformance report --tests-from ci` reads test results. A test that ran in several browsers
// becomes one case, which passes only if it passed in all of them.
import { readFileSync, writeFileSync } from "node:fs";
import { relative } from "node:path";

const read = (name) => JSON.parse(readFileSync(`test-results/${name}.json`, "utf8"));
const cases = new Map();

function add(file, titles, outcome, message = "") {
  const path = relative("", file).replaceAll("\\", "/");
  const key = JSON.stringify([path, ...titles]);
  const entry = cases.get(key) ?? { path, titles, outcomes: [], messages: [] };
  entry.outcomes.push(outcome);
  if (message) entry.messages.push(message);
  cases.set(key, entry);
}

const vitest = read("vitest");
for (const { name, status, message, assertionResults } of vitest.testResults) {
  if (status === "failed" && !assertionResults.some((test) => test.status === "failed")) add(name, ["(test file)"], "failed", message);
  for (const test of assertionResults) {
    const outcome = ["passed", "failed"].includes(test.status) ? test.status : "skipped";
    add(name, [...test.ancestorTitles, test.title], outcome, test.failureMessages.join("\n"));
  }
}

const playwright = read("playwright");
for (const { message } of playwright.errors) add("playwright.config.ts", ["(test run)"], "failed", message);
const visit = (suite, titles) => {
  for (const { title, tests } of suite.specs ?? []) {
    for (const test of tests) {
      const outcome = { expected: "passed", skipped: "skipped" }[test.status] ?? "failed";
      const errors = test.results.flatMap((result) => result.errors.map((error) => error.message));
      add(`${playwright.config.rootDir}/${suite.file}`, [...titles, title], outcome, errors.map((error) => `${test.projectName}: ${error}`).join("\n"));
    }
  }
  for (const child of suite.suites ?? []) visit(child, [...titles, child.title]);
};
for (const suite of playwright.suites) visit(suite, []);

const escape = (text) =>
  text
    .replace(/\u001b\[[\d;]*m/g, "")
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd]/g, "")
    .replace(/[&<>"\n]/g, (character) => `&#${character.charCodeAt(0)};`);

const totals = { passed: 0, failed: 0, skipped: 0 };
const body = [...cases.values()].map(({ path, titles, outcomes, messages }) => {
  const outcome = ["failed", "skipped"].find((each) => outcomes.includes(each)) ?? "passed";
  totals[outcome]++;
  const detail = { passed: "", skipped: "<skipped/>", failed: `<failure message="${escape(messages.join("\n"))}"/>` }[outcome];
  const suites = titles.slice(0, -1);
  return `${suites.map((title) => `<testsuite name="${escape(title)}">`).join("")}<testcase name="${escape(titles.at(-1))}" file="${escape(path)}">${detail}</testcase>${"</testsuite>".repeat(suites.length)}`;
});
if (!vitest.testResults.length || !playwright.suites.length) throw new Error("A test run reported no tests");

writeFileSync("test-results/junit.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<testsuites>\n${body.join("\n")}\n</testsuites>\n`);
console.log(`${cases.size} tests: ${totals.passed} passed, ${totals.failed} failed, ${totals.skipped} skipped`);
