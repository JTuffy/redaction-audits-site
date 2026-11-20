/* The validated sets, one row per claim: its hard set and its calibration set side by side, each
   with its size, how many cases the validator says text redaction leaves decidable, and its runs;
   any other build of the claim (an alias build) beside them; and the numbers that sum them up,
   which the Simulator overview shows too. */

import { callItems, decidableShare, splitBar } from "../../components/bars.js?v=29183e3c9a";
import { badge, cell, table } from "../../components/blocks.js?v=29183e3c9a";
import { factGrid } from "../../components/facts.js?v=29183e3c9a";
import { legend } from "../../components/legend.js?v=29183e3c9a";
import { readings } from "../../data/constants.js?v=29183e3c9a";
import {
  currentOf,
  currentSimSets,
  datasetHref,
  datasetOfSet,
  simSummary,
} from "../../data/datasets.js?v=29183e3c9a";
import { ledgerEntry } from "../../data/runs.js?v=29183e3c9a";
import { SITE } from "../../data/site.js?v=29183e3c9a";
import { ruleOf } from "../../data/studies.js?v=29183e3c9a";
import { esc } from "../../lib/dom.js?v=29183e3c9a";
import { READING } from "../../lib/labels.js?v=29183e3c9a";

// The key a claim's main sets are built under; any other key of the claim is another build.
const MAIN_KEYS = { hard: (id) => `${id}-hard`, calibration: (id) => `${id}-template` };

/* What the simulator holds: claims, sets, cases and how many sets pass their gates. */
export function setStats() {
  const s = simSummary();
  return factGrid([
    ["Claims", s.claims],
    ["Permission", s.shapes.permission],
    ["Prohibition", s.shapes.prohibition],
    ["Sets", s.sets],
    ["Cases", s.cases.toLocaleString()],
    ["Pass automated gates", `${s.passing} of ${s.sets}`],
  ]);
}

/* One set as a link: its size, a gate failure, its validator split and whether it has run. */
function setLink(b) {
  const d = datasetOfSet(b.key);
  const m = b.map?.text_redaction || {};
  const n = ((d ? currentOf(d) : null)?.runs || []).filter((r) => ledgerEntry(r)?.counted).length;
  const fail = b.gate_status === "fail" ? ` ${badge("fails a gate", "fail")}` : "";
  const title = `Under text redaction: ${m.decidable || 0} decidable, ${m.cant_decide || 0} can't decide, ${m.may_mislead || 0} may mislead`;
  return `<a class="set-cell" href="${d ? datasetHref(d) : "#/simulator/sets"}"><span><b>${b.kept}</b> cases${fail}</span>
    ${splitBar(m, readings(), { attrs: `title="${esc(title)}"` })}
    <span class="small muted">${decidableShare(m, readings())} decidable${n ? "" : " · not run"}</span></a>`;
}

function setCell(b, label) {
  const attrs = `data-label="${esc(label)}"`;
  return b ? cell(setLink(b), "", attrs) : cell("—", "faint", attrs);
}

/* The claim's other builds, each named by what its key adds to the claim's id. */
function otherBuilds(claim, builds) {
  const attrs = `data-label="Also built"`;
  if (!builds.length) return cell("—", "faint", attrs);
  const named = builds.map(
    (b) =>
      `<div class="set-other"><span class="small faint">${esc(b.key.slice(claim.id.length + 1))}</span>${setLink(b)}</div>`,
  );
  return cell(named.join(""), "", attrs);
}

export function setsIndex() {
  const sets = currentSimSets().map(({ b }) => b);
  const rows = (SITE.claims || []).map((c) => {
    const mine = sets.filter((b) => b.claim === c.id && b.tier);
    const main = (tier) => mine.find((b) => b.key === MAIN_KEYS[tier](c.id));
    const others = mine.filter((b) => !Object.values(MAIN_KEYS).some((key) => b.key === key(c.id)));
    return [
      `<a href="#/simulator/claims">${esc(c.title)}</a><div class="small muted">${esc(c.shape)}: ${esc(ruleOf(c.shape))}</div>`,
      setCell(main("hard"), "Hard set"),
      setCell(main("calibration"), "Calibration set"),
      otherBuilds(c, others),
    ];
  });
  const names = Object.fromEntries(readings().map((r) => [r, READING[r].toLowerCase()]));
  return (
    setStats() +
    table(["Claim", "Hard set", "Calibration set", "Also built"], rows, { cls: "left sets" }) +
    legend(callItems(names), { cls: "sets-key" })
  );
}
