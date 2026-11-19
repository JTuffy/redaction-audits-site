/* A run's results in one table: the unedited reads once, as the baseline, then a row per policy
   with its edited reads (right, unsure, wrong), the cases it lost and the judge's secret guess. */

import { readsBar } from "../../components/bars.js?v=da572d115d";
import { cell, num, table } from "../../components/blocks.js?v=da572d115d";
import { section } from "../../components/page.js?v=da572d115d";
import { policyName } from "../../data/constants.js?v=da572d115d";
import { runHref } from "../../data/runs.js?v=da572d115d";
import { esc } from "../../lib/dom.js?v=da572d115d";
import { f2, share } from "../../lib/format.js?v=da572d115d";
import { term } from "../../lib/tips.js?v=da572d115d";
import { byCase } from "./case-list.js?v=da572d115d";

const RIGHT = "right";

/* The policies' rows that carry reads scored against the label (builds before them have none). */
export const readRows = (r) => (r.table || []).filter((t) => t.reads_edited?.reads);

/* Right, unsure and wrong as whole percentages of a tally's reads ("79 · 15 · 6"). */
const split = (t) =>
  ["right", "unsure", "wrong"].map((o) => share(t[o], t.reads) ?? "—").join(" · ");

/* Cases the judge read right unedited and not after `policy`'s edit, of those it read right: from
   the run's samples, or null while they load. */
function lost(samples, policy) {
  if (!samples) return null;
  const cases = byCase(samples)
    .map((g) => g.pol[policy])
    .filter(Boolean);
  const before = cases.filter((s) => s.outcomes.judge_unedited === RIGHT);
  const after = before.filter((s) => s.outcomes.judge_edited !== RIGHT);
  return `${after.length} / ${before.length}`;
}

const readsCells = (t) => [
  cell(readsBar(t, { cls: "reads", all: true }), "bar-cell"),
  cell(split(t), "mono-cell"),
];

/* The results table; `samples` are the run's loaded samples, or null while they load. */
export function resultsSection(r, samples) {
  const rows = readRows(r);
  if (!rows.length) return "";
  const base = rows[0];
  const unedited = {
    cls: "baseline",
    cells: [
      cell("Unedited", "muted"),
      ...readsCells(base.reads_unedited),
      num(""),
      num(f2(base.guess_unedited)),
    ],
  };
  const policies = rows.map((t) => [
    `<a href="${runHref(r.name, "", { policy: t.policy })}">${esc(policyName(t.policy))}</a>`,
    ...readsCells(t.reads_edited),
    num(lost(samples, t.policy) ?? "—"),
    num(f2(t.guess_edited)),
  ]);
  const head = [
    "Policy",
    term("read_outcome", "Judge reads"),
    "Right · unsure · wrong %",
    num(term("lost_cases", "Lost")),
    num(term("secret_guess", "Secret guess")),
  ];
  return section("Results", table(head, [unedited, ...policies], { cls: "left results-table" }));
}
