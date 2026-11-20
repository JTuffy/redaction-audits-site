/* One case's judge reads drawn on 0–100: a dot per read on a track shaded by the outcome a score
   gets against the case's truth (right, unsure, wrong). The three-way bar shows many cases; this
   shows the reads of one. */

import { esc } from "../lib/dom.js?v=29183e3c9a";

const SCALE = 100;

/* `scores` are the reads' 0–100 scores; `truth` is the case's label ("violation" or anything
   innocent); `cleared` and `flagged` are the thresholds a read must reach to clear or flag. */
export function scoreTrack(scores, { truth, cleared, flagged }) {
  const side = truth === "violation" ? "violation" : "innocent";
  const dots = scores
    .map((s) => `<i style="--at:${Math.max(0, Math.min(SCALE, s))}"></i>`)
    .join("");
  const label = `${scores.length} reads: ${scores.map((s) => Math.round(s)).join(", ")}`;
  return `<span class="score-track ${side}" style="--cleared:${cleared};--flagged:${flagged}" role="img" aria-label="${esc(label)}">${dots}</span>`;
}
