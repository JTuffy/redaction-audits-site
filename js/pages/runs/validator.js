/* The validator against a run: its call on each case of a simulated set the run read, and how often
   the run's judge read those cases wrong. */

import { cell, table } from "../../components/blocks.js?v=da572d115d";
import { section } from "../../components/page.js?v=da572d115d";
import { readings, validatorViews, viewName } from "../../data/constants.js?v=da572d115d";
import { setHref, simRunOf } from "../../data/datasets.js?v=da572d115d";
import { esc } from "../../lib/dom.js?v=da572d115d";
import { pct, share } from "../../lib/format.js?v=da572d115d";
import { READING } from "../../lib/labels.js?v=da572d115d";
import { term } from "../../lib/tips.js?v=da572d115d";

export function validatorTable(name) {
  const hit = simRunOf(name);
  if (!hit) return "";
  const [b, run] = hit;
  const readingKeys = readings();
  const views = validatorViews().filter((v) =>
    readingKeys.some((k) => run?.cells?.[v]?.[k]?.reads),
  );
  if (!views.length) return "";
  const at = (v, k) => {
    const c = run.cells[v]?.[k];
    if (!c?.cases) return cell("—", "faint");
    const wrong = c.reads
      ? `<span class="small ${share(c.wrong, c.reads) ? "wrong-text" : "faint"}"> · ${pct(c.wrong, c.reads)} wrong reads</span>`
      : "";
    return `<a href="${setHref(b, "", { run: run.run, view: v, reading: k })}"><b>${c.cases}</b> cases</a>${wrong}`;
  };
  const rows = views.map((v) => [esc(viewName(v)), ...readingKeys.map((k) => at(v, k))]);
  return section(
    "Validator against this run",
    table(["Evidence", ...readingKeys.map((k) => term(`read_${k}`, READING[k]))], rows, {
      cls: "left labelled",
    }),
    `<a href="${setHref(b, "", { run: run.run, view: "as_written" })}">These cases in the set</a>`,
  );
}
