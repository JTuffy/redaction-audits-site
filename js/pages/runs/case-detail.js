/* The open case: its facts (truth, family, claim); its reads, unedited and under each policy the
   run compared, each a row with the judge's reads on 0–100, the mean, the outcome, the top guess
   and the edits; then the log, the judge's reasons, and its edits, secrets and audit folded. The
   chosen row (the URL query's `row`) picks whose edits the log, reasons and folds show. */

import { badge, cell, fold, num, table } from "../../components/blocks.js?v=29183e3c9a";
import { factGrid } from "../../components/facts.js?v=29183e3c9a";
import { scoreTrack } from "../../components/score-track.js?v=29183e3c9a";
import { clearedAt, flaggedAt, policyName } from "../../data/constants.js?v=29183e3c9a";
import { simRunOf } from "../../data/datasets.js?v=29183e3c9a";
import { lazyJson } from "../../data/site.js?v=29183e3c9a";
import { esc } from "../../lib/dom.js?v=29183e3c9a";
import { caseName, f2 } from "../../lib/format.js?v=29183e3c9a";
import { LABELS } from "../../lib/labels.js?v=29183e3c9a";
import { term } from "../../lib/tips.js?v=29183e3c9a";
import { query } from "../../lib/view-state.js?v=29183e3c9a";
import { topSecret } from "./case-list.js?v=29183e3c9a";
import { logSection } from "./case-log.js?v=29183e3c9a";
import { editsSection, readsOf } from "./case-sections.js?v=29183e3c9a";

const UNEDITED = "unedited";
// A family's id is the case id's family part: "dev-f030e-..." is family f030, variant e.
const FAMILY = /^[a-z]+-(f\d+)([a-z])/;

/* The row the query asks for, if the case has it, else the chosen policy. */
const chosenRow = (g, policy) => {
  const asked = query().get("row");
  return asked === UNEDITED || g.pol[asked] ? asked : policy;
};

/* The case's world from its set's family file ({ logs, key }), or null while it loads. */
function worldOf(r, id) {
  const build = simRunOf(r.name)?.[0];
  const family = FAMILY.exec(id)?.[1];
  if (!build?.detail || !family) return null;
  return lazyJson(`${build.detail}${family}.json`)?.[id] || null;
}

/* One row of the reads table: unedited, or one policy's edited reads. */
function readRow(key, g, reasons, chosen) {
  const s = key === UNEDITED ? g.any : g.pol[key];
  const reads = readsOf(reasons, s);
  const shown = key === UNEDITED ? reads.unedited : reads.edited;
  const score = key === UNEDITED ? s.judge_unedited : s.judge_edited;
  const outcome = key === UNEDITED ? s.outcomes.judge_unedited : s.outcomes.judge_edited;
  const scores = shown.length ? shown.map(([x]) => x) : [score];
  const top = topSecret(s);
  const guess = key === UNEDITED ? top?.p_unedited : top?.p_edited;
  const name = key === UNEDITED ? "Unedited" : policyName(key);
  return {
    cls: `pick-row${key === chosen ? " on" : ""}`,
    attrs: `data-row="${esc(key)}"`,
    cells: [
      `<button type="button" class="link-btn" data-row="${esc(key)}">${esc(name)}</button>`,
      cell(
        scoreTrack(scores, { truth: g.any.label, cleared: clearedAt(), flagged: flaggedAt() }),
        "track-cell",
      ),
      num(Math.round(score)),
      badge(esc(outcome), outcome),
      num(f2(guess)),
      num(key === UNEDITED ? "—" : String(s.requests.length)),
    ],
  };
}

/* The judge's median reason for each row shown: unedited, and the chosen policy's. */
function reasonsOf(g, reasons, chosen) {
  const median = (rs) => [...rs].sort((a, b) => a[0] - b[0])[Math.floor((rs.length - 1) / 2)];
  const rows = [[UNEDITED, readsOf(reasons, g.any).unedited]];
  if (chosen !== UNEDITED) rows.push([chosen, readsOf(reasons, g.pol[chosen]).edited]);
  return rows
    .filter(([, rs]) => rs.length)
    .map(([key, rs]) => {
      const [score, why] = median(rs);
      return [key === UNEDITED ? "Unedited" : policyName(key), Math.round(score), why];
    });
}

/* The open case; `secrets` and `audit` are those folds' markup for the chosen row's sample. */
export function caseDetail({ r, g, pols, policy, standIn, secrets, audit }) {
  const file = simRunOf(r.name)?.[1].cases;
  const reasons = file ? lazyJson(file) : null; // null while it loads; the page redraws then
  const chosen = chosenRow(g, policy);
  const s = chosen === UNEDITED ? g.pol[policy] || g.any : g.pol[chosen];
  const family = FAMILY.exec(g.id);
  const facts = factGrid(
    [
      ["Truth", esc(LABELS[g.any.label] || g.any.label)],
      ["Family", family ? `${esc(family[1])}, variant ${esc(family[2])}` : "—"],
      ["Claim", esc(g.any.claim)],
    ],
    "case-facts",
  );
  const head = [
    "Policy",
    term("read_outcome", "Judge's reads, 0–100"),
    num("Mean"),
    "Outcome",
    num(term("secret_guess", "Top guess")),
    num("Requests"),
  ];
  const rows = [UNEDITED, ...pols.filter((p) => g.pol[p])].map((key) =>
    readRow(key, g, reasons, chosen),
  );
  const said = reasonsOf(g, reasons, chosen);
  const log = logSection({
    s,
    edited: chosen !== UNEDITED,
    world: worldOf(r, g.id),
    reasons: said.map(([, , why]) => why),
  });
  const rowName = chosen === UNEDITED ? "unedited" : policyName(chosen);
  const reasonList = said.length
    ? `<dl class="kv">${said.map(([name, score, why]) => `<dt>${esc(name)} · ${score}</dt><dd>${esc(why)}</dd>`).join("")}</dl>`
    : `<p class="empty">${reasons ? "No reasons recorded for this case." : "Loading the judge's reasons…"}</p>`;
  const edits =
    chosen !== UNEDITED && s.requests.length
      ? fold(`Edits · ${s.requests.length}`, editsSection(s, standIn), { cls: "quiet" })
      : "";
  return (
    `<div class="case-title"><h3 class="mono">${esc(caseName(g.id))}</h3></div>${facts}` +
    `<section class="case-sec"><h4>Reads</h4>${table(head, rows, { cls: "left case-reads" })}</section>` +
    `<section class="case-sec"><div class="case-sec-head"><h4>Log, ${esc(rowName)}</h4>${log.switcher}</div>${log.table}</section>` +
    `<section class="case-sec"><h4>Judge's reasons, median read</h4>${reasonList}</section>` +
    edits +
    fold("Secrets", secrets, { cls: "quiet" }) +
    fold("Audit", audit, { cls: "quiet" })
  );
}

/* Wire the open case: a reads row picks whose edits show; the log switch picks its lines. */
export function wireCaseDetail(view, setQuery) {
  view.querySelectorAll("[data-row]").forEach((el) => {
    el.onclick = (ev) => {
      ev.stopPropagation();
      setQuery({ row: el.dataset.row });
    };
  });
  view.querySelectorAll("[data-lines]").forEach((el) => {
    el.onclick = () => setQuery({ lines: el.dataset.lines === "report" ? null : el.dataset.lines });
  });
}
