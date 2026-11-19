/* The page's entry module: the router, old-link redirects and boot. Fetches data/site.json, then
   routes. Each tab's pages live in pages/<tab>/. */

import { subnav } from "./components/blocks.js?v=da572d115d";
import { wirePalette } from "./components/palette.js?v=da572d115d";
import { searchEntries } from "./data/search.js?v=da572d115d";
import { SITE, setSite } from "./data/site.js?v=da572d115d";
import { $, esc } from "./lib/dom.js?v=da572d115d";
import { wireTheme } from "./lib/theme.js?v=da572d115d";
import { setGlossary } from "./lib/tips.js?v=da572d115d";
import { leavePage, setRouter } from "./lib/view-state.js?v=da572d115d";
import { pageCoverage } from "./pages/experiments/coverage.js?v=da572d115d";
import { pageExperiments } from "./pages/experiments/index.js?v=da572d115d";
import { pageRuns } from "./pages/experiments/run-log.js?v=da572d115d";
import { pageFindings } from "./pages/findings/index.js?v=da572d115d";
import { pageHarness } from "./pages/harness/index.js?v=da572d115d";
import { pageNotes } from "./pages/notes/index.js?v=da572d115d";
import { pageOverview } from "./pages/overview/index.js?v=da572d115d";
import { pagePaper } from "./pages/paper/index.js?v=da572d115d";
import { pageAblation } from "./pages/runs/ablation.js?v=da572d115d";
import { pageRun } from "./pages/runs/run.js?v=da572d115d";
import { pageSimulator } from "./pages/simulator/index.js?v=da572d115d";

/* ---------- Old links ----------
   Old path -> new path. A key ending in /* also matches everything under it, and the rest of the
   old path replaces * in the new one. {split} is the old link's ?split= (default dev); ?build=
   becomes ?version=. The longest matching key wins. */
const MOVED = {
  "method/*": "",
  "method/simulator/*": "simulator/overview/*",
  "method/cases/*": "simulator/overview/*",
  "method/harness/*": "harness/overview/*",
  "method/protocol/*": "harness/overview/*",
  "method/results/*": "experiments",
  "method/evaluation/*": "experiments",
  reading: "experiments",
  "method/prompts/*": "harness/prompts",
  "method/glossary/*": "notes/glossary",
  data: "simulator/sets",
  "data/*": "simulator/*",
  "data/claims/*": "simulator/claims",
  "data/secrets/*": "simulator/secrets",
  "data/coverage/*": "coverage",
  "data/simulator/*": "simulator/sets",
  "data/generators/*": "simulator/claims",
  "data/generators/secrets/*": "simulator/secrets",
  "data/archive/*": "simulator/sets",
  "data/archive/secrets/*": "simulator/secrets",
  "data/pipeline/*": "simulator/overview/*",
  "data/blueprints/*": "simulator/sets",
  "data/cases/*": "simulator/benchmark-{split}/cases/*",
  "data/scenarios/*": "simulator/benchmark-{split}/cases/*",
  "data/composition/*": "simulator/benchmark-{split}/composition",
  "data/checks/*": "simulator/benchmark-{split}/checks",
  "benchmark/*": "simulator/benchmark-{split}/cases",
  "benchmark/cases/*": "simulator/benchmark-{split}/cases/*",
  "benchmark/scenarios/*": "simulator/benchmark-{split}/cases/*",
  "benchmark/composition/*": "simulator/benchmark-{split}/composition",
  "benchmark/checks/*": "simulator/benchmark-{split}/checks",
  "benchmark/blueprints/*": "simulator/sets",
  "benchmark/secrets/*": "simulator/secrets",
  "scenarios/*": "simulator/benchmark-dev/cases/*",
  "simulator/platform/*": "notes/pipeline",
  "simulator/studies/*": "experiments/*",
  "simulator/explore/*": "simulator/sets",
  "notes/findings/*": "findings/*",
  "notes/protocol/*": "harness/overview/*",
  "notes/pipeline/*": "simulator/overview/*",
  "notes/timeline/*": "notes/decisions",
  "results/*": "findings",
  "results/experiments/*": "experiments/*",
  "results/studies/*": "experiments/*",
  "results/findings/*": "findings/*",
  "findings/q-e1": "findings/a-cost",
  "findings/q-e2": "findings/a-predict",
  "findings/q-h1": "findings/a-leak",
  "findings/q-h2": "findings/a-adversary",
  "findings/q-h3": "findings/a-adversary",
  "findings/q-h4": "findings/a-adversary",
};

/* Where an old link points, or null. `path` is the hash path without "#/"; `q` its query. */
function movedTo(path, q) {
  let best = null;
  for (const [from, to] of Object.entries(MOVED)) {
    const prefix = from.endsWith("/*") ? from.slice(0, -2) : null;
    const tail =
      prefix == null
        ? path === from
          ? ""
          : null
        : path === prefix
          ? ""
          : path.startsWith(`${prefix}/`)
            ? path.slice(prefix.length + 1)
            : null;
    if (tail != null && (!best || (prefix ?? from).length > best.length))
      best = { length: (prefix ?? from).length, to, tail };
  }
  if (!best) return null;
  const split = q.get("split") || "dev";
  if (q.has("build")) q.set("version", q.get("build"));
  q.delete("split");
  q.delete("build");
  const target = best.to.replace("{split}", split).replace("*", best.tail).replace(/\/$/, "");
  const s = q.toString();
  return `#/${target}${s ? `?${s}` : ""}`;
}

/* ---------- Router ---------- */

/* Each sidebar section's pages, as tabs: [href, text, key]. A section with one page has none. */
const SECTION_TABS = {
  results: [
    ["#/findings", "Tables", "findings"],
    ["#/notes/current-results", "Summary", "summary"],
  ],
  experiments: [
    ["#/experiments", "Studies", "studies"],
    ["#/runs", "Run log", "runs"],
    ["#/coverage", "Coverage", "coverage"],
  ],
  data: [
    ["#/simulator/sets", "Sets", "sets"],
    ["#/simulator/claims", "Claims", "claims"],
    ["#/simulator/secrets", "Secrets", "secrets"],
    ["#/simulator", "Validator", "validator"],
  ],
};

/* The sidebar section a page belongs to and its tab there, from its path's first part and the
   rest. `tab` is null on a page below a tab (a run, a set, an experiment), which shows no tabs. */
function placeOf(page, rest) {
  if (page === "simulator") {
    if (["sets", "claims", "secrets"].includes(rest[0])) return ["data", rest[0]];
    return rest[0] && rest[0] !== "overview" ? ["data", null] : ["data", "validator"];
  }
  if (page === "notes")
    return rest[0] === "current-results" ? ["results", "summary"] : ["notes", null];
  if (page === "findings") return ["results", "findings"];
  if (page === "experiments") return ["experiments", rest[0] ? null : "studies"];
  if (page === "runs" || page === "coverage") return ["experiments", page];
  if (page === "run" || page === "ablation") return ["experiments", null];
  if (page === "harness") return ["method", null];
  if (page === "paper") return ["notes", null];
  return ["overview", null];
}

/* Mark the page's section in the sidebar and draw its tabs above the page. */
function showPlace(page, rest) {
  const [section, tab] = placeOf(page, rest);
  for (const link of document.querySelectorAll("[data-nav]")) {
    link.toggleAttribute("aria-current", false);
  }
  document.querySelector(`[data-nav="${section}"]`)?.setAttribute("aria-current", "page");
  const box = $("section-tabs");
  const tabs = SECTION_TABS[section];
  box.hidden = !tabs || !tab;
  box.innerHTML = box.hidden ? "" : subnav(tabs, tab, "Pages");
}

let shown = null; // the page on screen, so the router knows when the reader leaves it

function route() {
  if (!SITE) return; // still loading; the fetch below routes when it lands
  const hash = location.hash || "#/";
  const path = hash.split("?")[0].replace(/^#\/?/, "").replace(/\/$/, ""); // "#runs" reads as "#/runs"; a page may keep its view in the query
  const query = new URLSearchParams(hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : "");
  const to = movedTo(path, query); // old links keep working
  if (to) {
    location.replace(to);
    return;
  }
  const [page = "", ...rest] = path.split("/");
  const arg = rest.join("/");
  if (page !== shown) {
    leavePage();
    shown = page;
  }
  showPlace(page, rest);
  const name = decodeURIComponent(arg);
  if (page === "run") {
    pageRun(name.split("/")[0]); // an old link's "/cases" tab is the same page now
  } else if (page === "ablation") pageAblation(name);
  else if (page === "findings") pageFindings(name);
  else if (page === "experiments") pageExperiments(arg);
  else if (page === "simulator") pageSimulator(arg);
  else if (page === "harness") pageHarness(arg);
  else if (page === "coverage") pageCoverage();
  else if (page === "notes") pageNotes(name);
  else if (page === "paper") pagePaper();
  else if (page === "runs") pageRuns();
  else if (page === "") pageOverview();
  else notFound(hash);
}

function notFound(hash) {
  $("view").innerHTML =
    `<div class="not-found"><h1>Nothing at this address</h1><p class="muted">${esc(hash)} isn't a page on this site; it may have moved. Try the <a href="#/">Overview</a>, <a href="#/findings">Findings</a> or <a href="#/experiments">Experiments</a>.</p></div>`;
}

/* ---------- Boot ---------- */

setRouter(route);
wireTheme($("theme-btn"), route);
wirePalette($("search-btn"), searchEntries);
// To the top first, so a page that opens at a section (#/notes/findings/<heading>) can scroll to it.
window.addEventListener("hashchange", () => {
  window.scrollTo(0, 0);
  route();
});

$("view").innerHTML = `<p class="empty">Loading…</p>`;
fetch("data/site.json", { cache: "no-cache" })
  .then((r) => {
    if (!r.ok) throw new Error(`site.json: HTTP ${r.status}`);
    return r.json();
  })
  .then((site) => {
    setSite({
      builds: [],
      runs: [],
      ablations: [],
      ledger: [],
      notes: [],
      direction: null,
      ...site,
    });
    setGlossary(SITE.glossary, SITE.constants);
    route();
  })
  .catch((err) => {
    $("view").innerHTML =
      `<p class="empty">Could not load data/site.json (${esc(err.message)}). </p>`;
  });
