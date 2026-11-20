/* The run log: every recorded run in one grid (AG Grid), with how its main policy's edited reads
   and secret guess came out; searchable, filterable by experiment, groupable by experiment and
   exportable. Smoke batches and replaced runs are hidden unless asked for, or unless the link
   names them. The filters live in the URL query. */

import { filterGroup } from "../../components/blocks.js?v=29183e3c9a";
import { factGrid } from "../../components/facts.js?v=29183e3c9a";
import { policyName, stanceName } from "../../data/constants.js?v=29183e3c9a";
import { datasetOfVersion, versionOf } from "../../data/datasets.js?v=29183e3c9a";
import { experimentHref, experimentOf } from "../../data/experiments.js?v=29183e3c9a";
import {
  allRuns,
  p1Run,
  runFlags,
  runHref,
  runJudge,
  runStatus,
  runType,
  shortCommit,
  tokensOf,
} from "../../data/runs.js?v=29183e3c9a";
import { SITE } from "../../data/site.js?v=29183e3c9a";
import { $, esc } from "../../lib/dom.js?v=29183e3c9a";
import { kTokens, money, shortWhen, stampOf } from "../../lib/format.js?v=29183e3c9a";
import { loadGrid } from "../../lib/grid.js?v=29183e3c9a";
import { CONDITION } from "../../lib/labels.js?v=29183e3c9a";
import { themeNow } from "../../lib/theme.js?v=29183e3c9a";
import { query, setQuery } from "../../lib/view-state.js?v=29183e3c9a";

const COLUMNS = [
  "when",
  "experiment",
  "part",
  "right",
  "guess",
  "dataset",
  "lab",
  "policies",
  "judge",
  "cases",
  "tokens",
  "spent",
  "type",
  "status",
  "commit",
  "version",
];

/* The policy a run's outcome columns show: contextual rewrite when it ran, as on the cases tab,
   else its first policy with reads. */
function mainRow(e) {
  const rows = (p1Run(e.name)?.table || []).filter((t) => t.reads_edited?.reads);
  return rows.find((t) => t.policy === "contextual_rewrite") || rows[0] || null;
}

function rowOf(e) {
  const c = e.config || {};
  const t = mainRow(e);
  return {
    href: runHref(e.name),
    when: stampOf(e.name) || "",
    day: shortWhen(e.name),
    experiment: experimentOf(e)?.id || "",
    part: e.part || "",
    right: t ? t.reads_edited.right / t.reads_edited.reads : null,
    guess: t?.guess_edited ?? null,
    shownPolicy: t ? policyName(t.policy) : "",
    type: runType(e),
    dataset: datasetOfVersion(c.data, c.split)?.title || versionOf(c.data).slice(0, 10),
    version: versionOf(c.data).slice(0, 10),
    lab: stanceName(e.stance) || "",
    policies:
      (c.policies || []).map(policyName).join(", ") ||
      (c.conditions || []).map((k) => CONDITION[k] || k).join(", "),
    judge: runJudge(e),
    cases: c.sample_ids?.length ?? c.limit ?? null,
    tokens: tokensOf(e) || null,
    spent: e.spent ?? null,
    commit: shortCommit(e),
    status: runFlags(e).join(", "),
  };
}

export function pageRuns() {
  const q = query();
  const named = (q.get("runs") || "").split(",").filter(Boolean); // a link to several runs (Findings, a set page)
  const showAll = q.get("all") === "1" || named.length > 0;
  const kept = allRuns().filter((e) => !named.length || named.includes(e.name));
  const experiment = q.get("experiment") || "";
  const grouped = q.get("group") === "1";
  const shown = kept.filter((e) => showAll || !runStatus(e));
  const rows = shown.filter((e) => !experiment || experimentOf(e)?.id === experiment);
  const experimentIds = [...new Set(shown.map((e) => experimentOf(e)?.id).filter(Boolean))].sort();
  const total = allRuns().reduce((a, e) => a + tokensOf(e), 0);
  const spentOnRuns = allRuns().reduce((a, e) => a + (e.spent || 0), 0);
  const spentOnReviews = (SITE.spend || []).reduce((a, r) => a + (r.spent || 0), 0);
  const totals = factGrid([
    ["Runs", allRuns().length],
    ["Tokens", kTokens(total)],
    ["Spent on runs", money(spentOnRuns)],
    spentOnReviews ? ["Spent on blind reviews", money(spentOnReviews)] : null,
  ]);
  const which = named.length
    ? `<span class="filter-group"><span class="filter-label">Runs</span><span class="small">${named.length} chosen · <a href="#/runs">All runs</a></span></span>`
    : filterGroup(
        "Runs",
        "show",
        [
          { key: "", text: "Results", n: kept.filter((e) => !runStatus(e)).length },
          { key: "1", text: "All", n: kept.length },
        ],
        showAll ? "1" : "",
      );
  const experimentPick = `<label class="filter-group"><span class="filter-label">Experiment</span><select id="run-experiment"><option value="">Any</option>${experimentIds.map((id) => `<option value="${esc(id)}"${id === experiment ? " selected" : ""}>${esc(id)}</option>`).join("")}</select></label>`;
  const order = filterGroup(
    "Order",
    "order",
    [
      { key: "", text: "Newest" },
      { key: "1", text: "By experiment" },
    ],
    grouped ? "1" : "",
  );
  const toolbar = `<div class="grid-bar"><input type="search" id="run-search" placeholder="Search runs" aria-label="Search runs">
    ${which}${experimentPick}${order}
    <button type="button" class="link-btn" id="run-csv">Export CSV</button></div>`;
  $("view").innerHTML = `${totals}${toolbar}<div id="run-grid" class="run-grid"></div>`;
  for (const b of document.querySelectorAll("[data-show]"))
    b.addEventListener("click", () => setQuery({ all: b.dataset.show || null }));
  for (const b of document.querySelectorAll("[data-order]"))
    b.addEventListener("click", () => setQuery({ group: b.dataset.order || null }));
  $("run-experiment").addEventListener("change", (ev) =>
    setQuery({ experiment: ev.target.value || null }),
  );
  const data = rows.map(rowOf);
  // Grouped, the runs sort by experiment then newest first, and each experiment's first run is
  // marked where the group starts.
  if (grouped) {
    data.sort((a, b) => a.experiment.localeCompare(b.experiment) || b.when.localeCompare(a.when));
    data.forEach((r, i) => {
      r.groupStart = i > 0 && r.experiment !== data[i - 1].experiment;
    });
  }
  loadGrid()
    .then((agGrid) => {
      const el = $("run-grid");
      if (!el) return;
      el.className = `run-grid ${themeNow() === "dark" ? "ag-theme-quartz-dark" : "ag-theme-quartz"}`;
      const link = (p) =>
        p.value ? `<a href="${experimentHref(p.value)}">${esc(p.value)}</a>` : "";
      const api = agGrid.createGrid(el, {
        rowData: data,
        columnDefs: [
          {
            field: "when",
            headerName: "Run at",
            sort: grouped ? null : "desc",
            width: 130,
            valueFormatter: (p) => p.data.day,
            cellRenderer: (p) => `<a href="${p.data.href}">${esc(p.data.day)}</a>`,
            filter: false,
          },
          {
            field: "experiment",
            headerName: "Experiment",
            cellRenderer: link,
            width: 240,
            filter: "agTextColumnFilter",
          },
          { field: "part", headerName: "Part", width: 76, hide: true },
          {
            field: "right",
            headerName: "Reads right",
            headerTooltip:
              "Share of the main policy's edited reads right (contextual rewrite if it ran)",
            width: 124,
            type: "numericColumn",
            filter: "agNumberColumnFilter",
            valueFormatter: (p) => (p.value == null ? "—" : `${Math.round(100 * p.value)}%`),
            tooltipValueGetter: (p) => p.data.shownPolicy,
          },
          {
            field: "guess",
            headerName: "Secret guess",
            headerTooltip: "The judge's mean probability on the secret's true value, edited",
            width: 130,
            type: "numericColumn",
            filter: "agNumberColumnFilter",
            valueFormatter: (p) => (p.value == null ? "—" : p.value.toFixed(2)),
          },
          { field: "dataset", headerName: "Dataset", width: 170, filter: "agTextColumnFilter" },
          { field: "lab", headerName: "Lab", width: 130, filter: "agTextColumnFilter" },
          {
            field: "policies",
            headerName: "Policies",
            flex: 1,
            minWidth: 140,
            filter: "agTextColumnFilter",
          },
          {
            field: "judge",
            headerName: "Judge",
            width: 110,
            filter: "agTextColumnFilter",
            hide: true,
          },
          {
            field: "cases",
            headerName: "Cases",
            width: 88,
            type: "numericColumn",
            filter: "agNumberColumnFilter",
          },
          {
            field: "tokens",
            headerName: "Tokens",
            width: 100,
            hide: true,
            type: "numericColumn",
            valueFormatter: (p) => (p.value ? kTokens(p.value) : "—"),
          },
          {
            field: "spent",
            headerName: "Spent",
            width: 92,
            hide: true,
            type: "numericColumn",
            valueFormatter: (p) => (p.value == null ? "—" : money(p.value)),
          },
          {
            field: "type",
            headerName: "Type",
            width: 130,
            filter: "agTextColumnFilter",
            hide: true,
          },
          { field: "status", headerName: "Status", width: 130, hide: true },
          { field: "commit", headerName: "Commit", width: 96, cellClass: "mono", hide: true },
          {
            field: "version",
            headerName: "Data version",
            width: 120,
            cellClass: "mono",
            hide: true,
          },
        ],
        defaultColDef: { sortable: true, resizable: true, filter: true, floatingFilter: false },
        rowHeight: 34,
        headerHeight: 36,
        animateRows: false,
        // A row opens its run on click, or on Enter once a cell has the focus (arrows move it).
        onRowClicked: (ev) => {
          if (ev.event?.target?.closest("a")) return;
          location.hash = ev.data.href;
        },
        onCellKeyDown: (ev) => {
          if (ev.event?.key === "Enter" && !ev.event.target.closest("a"))
            location.hash = ev.data.href;
        },
        getRowClass: (p) =>
          [p.data.status ? "run-dim" : "", p.data.groupStart ? "run-group-start" : ""].join(" "),
      });
      $("run-search").addEventListener("input", (ev) =>
        api.setGridOption("quickFilterText", ev.target.value),
      );
      $("run-csv").onclick = () =>
        api.exportDataAsCsv({ fileName: "runs.csv", columnKeys: COLUMNS });
    })
    .catch(() => {
      const el = $("run-grid");
      if (el) el.innerHTML = `<p class="empty">The run table couldn't load.</p>`;
    });
}
