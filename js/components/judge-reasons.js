/* A judge's reads of one question as a list: each read's score, how it fares against the label
   (right, unsure or wrong), and the reason the judge gave. `reads` holds [score, reason, outcome]
   triples, as the build writes a run's reasons file. */

import { esc } from "../lib/dom.js?v=da572d115d";
import { sc } from "../lib/format.js?v=da572d115d";

const NO_REASON = `<span class="faint">No reason recorded.</span>`;

export const readReasons = (reads) =>
  `<ol class="sim-reasons">${reads
    .map(
      ([score, reason, outcome]) =>
        `<li><span class="sim-score ${esc(outcome)}">${sc(score)}</span><p>${esc(reason) || NO_REASON}</p></li>`,
    )
    .join("")}</ol>`;
