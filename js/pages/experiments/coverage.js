/* Coverage: what each judge has read, by lab stance and policy, on each group of current sets.
   A group's sets are read together (a study draws its cases across them), so a cell sums them.
   Each judge shows once per cell, at its best standing: a result under the protocol in use, else
   a pilot, else a result under an earlier protocol. */

import { table } from "../../components/blocks.js?v=29183e3c9a";
import { pageHead, section } from "../../components/page.js?v=29183e3c9a";
import { judgeName, policyKeys, policyName, stanceName } from "../../data/constants.js?v=29183e3c9a";
import { datasetHref, datasets } from "../../data/datasets.js?v=29183e3c9a";
import { SITE } from "../../data/site.js?v=29183e3c9a";
import { $, esc } from "../../lib/dom.js?v=29183e3c9a";
import { term } from "../../lib/tips.js?v=29183e3c9a";

/* A judge's standings in a cell, best first: the field that holds each, its chip class, its name. */
const STANDINGS = [
  ["now", "", "results"],
  ["pilot", "pilot", "pilot"],
  ["earlier", "earlier", "earlier protocol"],
];
const GROUPS = [
  ["names", "Hard sets: the secret is a name"],
  ["evidence", "Hard sets: the secret is the evidence"],
  ["calibration", "Calibration sets"],
];

function groupOf(d) {
  const from = d.drawn_from;
  if (!from) return null;
  if (from.tier === "calibration") return "calibration";
  return (SITE.claims || []).find((c) => c.id === from.claim)?.compares ? "evidence" : "names";
}

/* One judge's reads of one policy under one stance, summed over a group's sets, per standing:
   { runs, cases } with cases null when a run read a whole set. */
function summed(rows, policy) {
  const judges = new Map();
  for (const r of rows)
    for (const j of r.cells[policy] || []) {
      const mine = judges.get(j.judge) || { now: null, pilot: null, earlier: null, old: 0 };
      const parts = { now: j, pilot: j.pilot, earlier: j.earlier_protocol };
      for (const [key] of STANDINGS) {
        const part = parts[key];
        if (!part.runs.length) continue;
        const sum = mine[key] || { runs: [], cases: 0 };
        sum.runs.push(...part.runs);
        sum.cases = sum.cases == null || part.cases == null ? null : sum.cases + part.cases;
        mine[key] = sum;
      }
      mine.old += j.earlier_runs.length;
      judges.set(j.judge, mine);
    }
  return judges;
}

function chips(judges) {
  const out = [];
  for (const [judge, mine] of judges) {
    const best = STANDINGS.find(([key]) => mine[key]);
    if (!best) continue; // read only on an earlier version of the sets
    const [key, cls] = best;
    const said = STANDINGS.filter(([k]) => mine[k]).map(
      ([k, , name]) => `${name}: ${mine[k].cases ?? "all"} cases, ${mine[k].runs.length} runs`,
    );
    if (mine.old) said.push(`earlier versions of the sets: ${mine.old} runs`);
    const href = `#/runs?runs=${mine[key].runs.map(encodeURIComponent).join(",")}`;
    out.push(
      `<a class="chip${cls ? ` ${cls}` : ""}" href="${href}" title="${esc(said.join("\n"))}">${esc(judgeName(judge, "judge"))} ${mine[key].cases ?? "all"}</a>`,
    );
  }
  return out.join(" ");
}

function groupTable(sets) {
  const names = new Set(sets.map((d) => d.name));
  const rows = (SITE.coverage || []).filter((r) => r.stance && names.has(r.dataset));
  const stances = [...new Set(rows.map((r) => r.stance))];
  const policies = policyKeys();
  /* One row of chips per stance, one cell per policy; "" where no judge has read it. */
  const chipsOf = (stance, policy) =>
    chips(
      summed(
        rows.filter((r) => r.stance === stance),
        policy,
      ),
    );
  const byStance = stances.map((stance) => ({
    stance,
    cells: policies.map((policy) => chipsOf(stance, policy)),
  }));

  /* Leave out a policy no stance was read under, and a stance read under none. */
  const usedColumns = policies
    .map((_, column) => column)
    .filter((column) => byStance.some((row) => row.cells[column]));
  const readStances = byStance.filter((row) => row.cells.some(Boolean));
  if (!readStances.length) return `<p class="muted small">No runs yet.</p>`;

  const empty = `<span class="faint">·</span>`;
  const head = [
    "Lab",
    ...usedColumns.map((column) => term(policies[column], esc(policyName(policies[column])))),
  ];
  const lines = readStances.map((row) => [
    esc(stanceName(row.stance)),
    ...usedColumns.map((column) => row.cells[column] || empty),
  ]);
  return table(head, lines, { cls: "left coverage" });
}

function coverageGrid() {
  const current = datasets().filter((d) => d.status === "current");
  const key = `<p class="muted small">Cases read, by judge. <span class="chip">result</span> under the protocol in use · <span class="chip pilot">pilot</span> · <span class="chip earlier">earlier protocol</span>.</p>`;
  const groups = GROUPS.map(([id, title]) => {
    const sets = current.filter((d) => groupOf(d) === id);
    if (!sets.length) return "";
    const links = sets.map((d) => `<a href="${datasetHref(d)}">${esc(d.name)}</a>`).join(", ");
    return section(title, `<p class="small faint">${links}</p>${groupTable(sets)}`);
  }).join("");
  const byName = Object.fromEntries(datasets().map((d) => [d.name, d]));
  const other = (SITE.coverage || []).filter((r) => r.other);
  const others = other.length
    ? section(
        "Judge-only runs",
        table(
          ["Dataset", "Runs"],
          other.map((r) => [
            esc(byName[r.dataset]?.title || r.dataset),
            Object.entries(r.other)
              .map(([k, n]) => `${n} ${esc(k.toLowerCase())}`)
              .join(" · "),
          ]),
          { cls: "left" },
        ),
      )
    : "";
  return key + groups + others;
}

export function pageCoverage() {
  $("view").innerHTML = `<div>${pageHead({ title: "Coverage" })}</div>${coverageGrid()}`;
}
