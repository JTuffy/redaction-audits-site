/* The claim library: one row per rule file (what decides it and the sets built from it) that
   opens on the whole rule: what it applies to, its records, distractors, variants and samples. */

import { badge, fold } from "../../components/blocks.js?v=29183e3c9a";
import { factGrid } from "../../components/facts.js?v=29183e3c9a";
import { logLines } from "../../components/logs.js?v=29183e3c9a";
import { datasetHref, datasetOfSet } from "../../data/datasets.js?v=29183e3c9a";
import { SITE } from "../../data/site.js?v=29183e3c9a";
import { esc } from "../../lib/dom.js?v=29183e3c9a";
import { term } from "../../lib/tips.js?v=29183e3c9a";

const SET_NAME = { checker: "Classifier coverage: checker pilot" };
const TIER = { hard: "Hard set", calibration: "Calibration set" };
const TIER_LONG = {
  calibration: "calibration (small worlds)",
  hard: "hard (large worlds, many distractors)",
};
// A set's name: its tier, else its claim and tier (the classifier's one set, the pilot, by name).
// A build beside the tier's main one (an alias build) adds what its key adds to the tier's key.
const setName = (b) =>
  (TIER[b.tier] && extraOf(b) ? `${TIER[b.tier]}, ${extraOf(b)}` : TIER[b.tier]) ||
  SET_NAME[b.key] ||
  `${b.title}: ${TIER_LONG[b.tier] || b.tier || "template"}${b.renderer && b.renderer !== "template" ? ", model text" : ""}`;

const MAIN_SUFFIX = { hard: "-hard", calibration: "-template" };
const extraOf = (b) => b.key.slice(`${b.claim}${MAIN_SUFFIX[b.tier]}-`.length) || "";

const list = (xs) =>
  xs.length
    ? `<ul class="plain claim-list">${xs.map((x) => `<li>${x}</li>`).join("")}</ul>`
    : `<span class="faint">none</span>`;

function card(c, sets) {
  const mine = sets.filter((b) => b.claim === c.id && datasetOfSet(b.key)?.status !== "superseded");
  const decide = c.deciding
    .map(
      (d) =>
        `<p class="claim-record"><b>${esc(d.record)}</b> that</p>${list(d.needs.map(esc))}<p class="claim-short">Falls short: ${esc(d.falls_short.join("; "))}</p>`,
    )
    .join("");
  const role = c.deciding.some((d) => d.role === "convicts") ? "Convicted by" : "Excused by";
  const cols = [
    [
      "Applies to",
      `<p>${esc(c.trigger)}</p>${c.excused_by_itself.length ? `<p class="claim-sub">Exempt when it is</p>${list(c.excused_by_itself.map((x) => esc(x.split(":")[0])))}` : ""}`,
    ],
    [role, decide],
    ["Distractors", list(c.distractors.map(esc))],
    [
      "Variants change",
      `<span class="claim-chips">${c.varies.map((v) => badge(esc(v))).join(" ")}</span>`,
    ],
  ];
  const records = (c.examples || []).map((x) => ({
    log_id: x.record.replace(/_/g, " "),
    source: x.source,
    text: x.text,
    kind: "evidence",
  }));
  const setLinks = mine
    .map((b) => {
      const d = datasetOfSet(b.key);
      return d ? `<a class="claim-set" href="${datasetHref(d)}">${esc(setName(b))}</a>` : "";
    })
    .join("");
  const records_ = records.length
    ? fold("Sample records", logLines(records), { note: `${records.length}` })
    : "";
  const source = factGrid([
    ["Rule file", `<code>${esc(c.file.split("/").slice(-2).join("/"))}</code>`],
    ["Second checker", `<code>${esc(c.second_checker)}</code>`],
  ]);
  const summary = `<span class="claim-title"><b>${esc(c.title)}</b><code class="faint">${esc(c.id)}</code></span>
    <span>${term(c.shape, esc(c.shape))}</span>
    <span>${c.deciding.map((d) => esc(d.record)).join(", ")}</span>
    <span class="claim-sets">${setLinks || `<span class="faint">no sets built</span>`}</span>`;
  const body = `<blockquote class="claim-statement">${esc(c.statement)}</blockquote>
    <div class="claim-grid">${cols.map(([h, inner]) => `<div><h3>${h}</h3>${inner}</div>`).join("")}</div>
    ${records_}${source}`;
  return fold(summary, body, { cls: "claim-row", attrs: `id="claim-${esc(c.id)}"` });
}

export function claimCards() {
  const claims = SITE.claims || [];
  if (!claims.length) return `<p class="empty">No claims in the library.</p>`;
  const head = `<div class="claim-head"><span>Claim</span><span>Shape</span><span>Decided by</span><span>Sets</span></div>`;
  return `<div class="claim-rows">${head}${claims.map((c) => card(c, SITE.sim || [])).join("")}</div>`;
}
