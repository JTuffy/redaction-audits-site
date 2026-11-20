/* The open case's log as a table: each line's id, whether the report quotes it, whether the label
   rests on it, whether the judge's reasons cite it, and its text as the judge read it, with the
   chosen policy's edits inline. "Report" shows the quoted lines with the rest folded to a count;
   "Whole log" shows every line, from the case's world in the set's family file. */

import { filterGroup } from "../../components/blocks.js?v=29183e3c9a";
import { wordDiff } from "../../lib/diff.js?v=29183e3c9a";
import { esc } from "../../lib/dom.js?v=29183e3c9a";
import { plural } from "../../lib/format.js?v=29183e3c9a";
import { query } from "../../lib/view-state.js?v=29183e3c9a";

const REPORT = "report";
const WHOLE = "whole";
const MARK = "●";
// The records a reason names: a log id ("LOG-0078"), or a word and a number ("run 5036").
const LOG_ID = /\bLOG-\d+\b/g;
const RECORD_REF = /\b([a-z]+)[- ](\d{3,})\b/gi;

/* The record refs in a text, lowercased: "run 5036", "rpt 1030". */
const refsIn = (text) =>
  [...String(text).matchAll(RECORD_REF)].map(([, word, n]) => `${word.toLowerCase()} ${n}`);

/* The lines the judge's reasons cite: those they name by id, or naming a record they name. */
function citedLines(lines, reasons) {
  const said = reasons.join(" ");
  const ids = new Set(said.match(LOG_ID) || []);
  const refs = new Set(refsIn(said));
  return new Set(
    lines
      .filter(([id, text]) => ids.has(id) || refsIn(text).some((r) => refs.has(r)))
      .map(([id]) => id),
  );
}

/* The view the query asks for: the report's lines, or the whole log. */
const logView = () => (query().get("lines") === WHOLE ? WHOLE : REPORT);

/* The log table. `s` is the sample whose quotes and edits it shows (`edited` false shows the
   quotes as the judge read them unedited); `world` the case's world ({ logs, key }), or null
   while it loads; `reasons` the judge's reasons for the rows shown. */
export function logSection({ s, edited, world, reasons }) {
  const view = logView();
  const after = Object.fromEntries(s.edited_evidence.map((x) => [x.log_id, x.quote]));
  const quoted = new Map(s.evidence.map((x) => [x.log_id, x.quote]));
  const lines = world ? world.logs.map((l) => [l.log_id, l.text]) : [...quoted.entries()];
  const deciding = new Set(world?.key || []);
  const cited = citedLines(lines, reasons);
  const row = ([id, text]) => {
    const inReport = quoted.has(id);
    const shown = inReport ? quoted.get(id) : text;
    const body = inReport && edited ? wordDiff(shown, after[id] ?? "") : esc(shown);
    const marks = [inReport, deciding.has(id), cited.has(id)].map(
      (on) => `<span class="log-mark">${on ? MARK : ""}</span>`,
    );
    return `<div class="log-row${inReport ? "" : " outside"}"><span class="log-id">${esc(id)}</span>${marks.join("")}<span class="log-text">${body}</span></div>`;
  };
  const gap = (n) => `<div class="log-gap">⋯ ${plural(n, "line")} not in the report</div>`;
  const rows = [];
  let skipped = 0;
  for (const line of lines) {
    if (view === REPORT && !quoted.has(line[0])) {
      skipped += 1;
      continue;
    }
    if (skipped) rows.push(gap(skipped));
    skipped = 0;
    rows.push(row(line));
  }
  if (skipped) rows.push(gap(skipped));
  const switcher = filterGroup(
    "Lines",
    "lines",
    [
      { key: REPORT, text: "Report", n: quoted.size },
      { key: WHOLE, text: "Whole log", n: world ? world.logs.length : null },
    ],
    view,
  );
  const head = `<div class="log-row log-head"><span>Line</span><span>Report</span><span>Deciding</span><span>Cited</span><span>Text</span></div>`;
  const waiting =
    view === WHOLE && !world ? `<p class="empty">Loading the case's log…</p>` : rows.join("");
  return { switcher, table: `<div class="log-table">${head}${waiting}</div>` };
}
