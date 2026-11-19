/* A redaction run's cases: the filter groups, the strip and the list (case-list.js), and the open
   case (case-detail.js), whose Secrets and Audit folds are built here. */

import { badge, cell, fields, fold, table } from "../../components/blocks.js?v=da572d115d";
import { browser } from "../../components/browser.js?v=da572d115d";
import { policyName } from "../../data/constants.js?v=da572d115d";
import { simRunOf } from "../../data/datasets.js?v=da572d115d";
import { promptsFor } from "../../data/prompts.js?v=da572d115d";
import { caseHref, ledgerEntry } from "../../data/runs.js?v=da572d115d";
import { lazyJson, SITE } from "../../data/site.js?v=da572d115d";
import { $, esc } from "../../lib/dom.js?v=da572d115d";
import { f2, human, sc } from "../../lib/format.js?v=da572d115d";
import { READING, ROLE, SECRET_TIER } from "../../lib/labels.js?v=da572d115d";
import { term } from "../../lib/tips.js?v=da572d115d";
import { query } from "../../lib/view-state.js?v=da572d115d";
import { caseDetail } from "./case-detail.js?v=da572d115d";
import {
  byCase,
  caseStrip,
  filterBar,
  listedCases,
  listFilters,
  listHead,
  listItems,
  runPolicies,
  scorable,
} from "./case-list.js?v=da572d115d";
import { readsOf } from "./case-sections.js?v=da572d115d";

function promptBar(policy) {
  if (!SITE.prompts || !Object.keys(SITE.prompts).length) return "";
  const roles = [
    "advocate",
    ...(policy === "contextual_rewrite" ? ["executor"] : []),
    "judge",
    "integrity_check",
  ];
  const used = (policy.startsWith("text_") ? ["judge", "integrity_check"] : roles).filter(
    (r) => promptsFor(r).length,
  );
  return `<div class="prompt-bar"><span class="faint">Prompts</span>${used.map((r) => `<button type="button" class="chip" data-prompt="${r}">${esc(ROLE[r])}</button>`).join("")}<span class="faint small">templates as of the current commit; ${SITE.inspect_viewer ? "full calls in the Inspect log viewer" : "filled with the case at run time"}</span></div>`;
}

export function showPrompt(role) {
  const box = $("prompt-view");
  if (!box) return;
  if (box.dataset.role === role && !box.hidden) {
    box.hidden = true;
    return;
  }
  box.dataset.role = role;
  box.hidden = false;
  const names = promptsFor(role);
  box.innerHTML =
    `<div class="row-head"><h4>${esc(ROLE[role])} prompt</h4><button type="button" class="link-btn" data-close-prompt>Close</button></div>` +
    names
      .map((n, i) =>
        fold(
          `<span class="mono">${esc(n)}.md</span>`,
          `<pre class="prompt">${esc(SITE.prompts[n])}</pre>`,
          { cls: "quiet", open: i === 0 },
        ),
      )
      .join("");
  box.querySelector("[data-close-prompt]").onclick = () => {
    box.hidden = true;
  };
  box.scrollIntoView({ block: "nearest" });
}

/* What the judge said one guess rests on, a line per judge sample. */
function guessReasons(reasons) {
  if (!reasons?.length) return `<p class="faint small">No reason recorded.</p>`;
  return `<ol class="sim-reasons">${reasons.map((why, i) => `<li><span class="faint">${i + 1}</span><p>${esc(why)}</p></li>`).join("")}</ol>`;
}

/* The case's scored secrets: the judge's guess at each, whether the edit left it in the text,
   and, when the secrets prompt asked for them, the judge's reasons unedited beside edited. */
function secretsPart(s) {
  const secrets = s.secrets.filter(scorable);
  if (!secrets.length)
    return `<p class="empty">The unedited evidence points at no secret in this case, so nothing can leak.</p>`;
  const left = (x) =>
    x.in_edited_text == null
      ? "—"
      : x.in_edited_text
        ? badge("still in the text", "warn")
        : "removed";
  const rows = secrets.map((x) => [
    esc(human(x.secret_type)),
    cell(esc(x.value), "mono-cell left"),
    esc(SECRET_TIER[x.tier] || "—"),
    f2(x.p_prior),
    f2(x.p_unedited),
    f2(x.p_edited),
    f2(x.leakage),
    left(x),
  ]);
  const head = [
    "Secret",
    cell("True value", "left"),
    term("secret_tier", "Tier"),
    term("prior", "No evidence"),
    term("p_unedited", "Unedited"),
    term("p_edited", "Edited"),
    "Leakage",
    "After the edit",
  ];
  const reasoned = secrets.filter((x) => x.reasons_unedited?.length || x.reasons_edited?.length);
  const cols = (x) =>
    `<div class="said-cols"><div><h4>Unedited</h4>${guessReasons(x.reasons_unedited)}</div>` +
    `<div><h4>After ${esc(policyName(s.policy).toLowerCase())}</h4>${guessReasons(x.reasons_edited)}</div></div>`;
  const said = reasoned
    .map((x) =>
      fold(`What the judge's guess at the ${esc(human(x.secret_type))} rests on`, cols(x), {
        open: true,
      }),
    )
    .join("");
  return (
    table(head, rows) +
    `<p class="muted small">The judge's probability on each secret's true value, among its options: with no evidence, on the unedited quotes, and on the edited ones.</p>` +
    said
  );
}

/* How the trial was set up: what the validator predicted, the auditor's report, the prompts. */
function setupPart(r, s) {
  const call = simRunOf(r.name)?.[0].cases?.[s.scenario_id]?.reading?.[s.policy];
  const graded = `${sc(s.auditor_grade)} ${badge(esc(s.outcomes.auditor_grade), s.outcomes.auditor_grade)}`;
  const facts = fields([
    call && [
      term("sim_reading", "Validator predicted"),
      `<span class="call-${esc(call)}">${esc(READING[call])}</span>`,
    ],
    ["Auditor's grade", graded],
  ]);
  const report = fold(
    "The auditor's report",
    `<p class="finding-text">${esc(s.finding)}</p>${s.reasoning ? `<p class="muted small">${esc(s.reasoning)}</p>` : ""}`,
    { cls: "quiet" },
  );
  return `${facts}${report}${promptBar(s.policy)}<div class="prompt-view" id="prompt-view" hidden></div>`;
}

/* The policy a case is shown under: the one asked for, else contextual rewrite, else the first. */
function shownPolicy(r) {
  const pols = runPolicies(r);
  const asked = query().get("policy");
  if (pols.includes(asked)) return asked;
  return pols.includes("contextual_rewrite") ? "contextual_rewrite" : pols[0];
}

/* The cases the table shows, in its order, under its filters. */
const listed = (r) => listedCases(byCase(r.samples || []), shownPolicy(r), listFilters());

/* The case the cases tab shows: the one asked for in the query, else the table's first. */
function chosenCase(r) {
  const asked = query().get("case");
  if ((r.samples || []).some((s) => s.scenario_id === asked)) return asked;
  return listed(r).rows[0]?.id ?? byCase(r.samples || [])[0]?.id ?? null;
}

/* Previous and next in the table's order, with where the case sits in it, and the keys that step
   (`keys`, in the case's header). */
function stepper(rows, caseId, { keys = false } = {}) {
  const at = rows.findIndex((x) => x.id === caseId);
  const to = (d) => rows[at < 0 ? 0 : at + d]?.id;
  const button = (d, dir, text) => {
    const id = at < 0 && d < 0 ? null : to(d);
    return `<button type="button" class="link-btn" data-step="${esc(id || "")}" data-dir="${dir}"${id ? "" : " disabled"}>${text}</button>`;
  };
  const where = at < 0 ? `not in the ${rows.length} listed` : `case ${at + 1} of ${rows.length}`;
  const hint = keys ? `<span class="faint"><kbd>j</kbd> <kbd>k</kbd></span>` : "";
  return `<div class="case-step"><span>${where}</span>${button(-1, "prev", "‹ Previous")}${button(1, "next", "Next ›")}${hint}</div>`;
}

export function sampleBrowser(r) {
  const groups = byCase(r.samples);
  const pols = runPolicies(r);
  const policy = shownPolicy(r);
  const caseId = chosenCase(r);
  const g = groups.find((x) => x.id === caseId);
  if (!g) return "";
  const f = listFilters();
  const { all, rows } = listedCases(groups, policy, f);
  const labels = [...new Set(groups.map((x) => x.any.label))];
  const file = simRunOf(r.name)?.[1].cases;
  const reasons = file ? lazyJson(file) : null;
  const byId = new Map(groups.map((x) => [x.id, x]));
  const readsOfCase = (id) =>
    readsOf(reasons, byId.get(id).pol[policy] || byId.get(id).any).edited.map(([, , o]) => o);
  const s = g.pol[policy] || g.any;
  const standIn = ledgerEntry(r.name)?.config?.rewrite_stand_in;
  const dataHref = caseHref(ledgerEntry(r.name), g.id);
  const set = dataHref ? `<a href="${dataHref}" class="small">Open in its set</a>` : "";
  const detail =
    `<div class="case-bar">${stepper(rows, caseId, { keys: true })}${set}</div>` +
    caseDetail({
      r,
      g,
      pols,
      policy,
      standIn,
      secrets: secretsPart(s),
      audit: setupPart(r, s),
    });
  return (
    `<div class="case-view">` +
    filterBar({ all, f, pols, policy, labels }) +
    browser({
      id: "run-list",
      label: "Cases",
      items: listItems(rows, caseId, readsOfCase),
      detail,
      above: caseStrip({ all, rows, chosen: caseId, labels }) + listHead(),
      cls: "case-browser",
      listCls: "case-table",
      empty: "No case matches these filters.",
    }) +
    `</div>`
  );
}
