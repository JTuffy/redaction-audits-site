/* Where an experiment stands, from its recorded runs against its plan, never from a hand-set
   status; and where a question stands, from the experiments behind it and its Findings answer.
   One rule each, so no two pages can disagree. */

import { answerIsCurrent, answers } from "./answers.js?v=da572d115d";
import {
  expectationIsDraft,
  experimentOf,
  experiments,
  outcomesOf,
  planOf,
} from "./experiments.js?v=da572d115d";
import { allRuns } from "./runs.js?v=da572d115d";

export const ENDED = ["settled", "superseded", "blocked"];
export const runsOf = (x) => allRuns().filter((e) => experimentOf(e) === x);
/* An experiment's runs that count, with a pilot's own batches, its record (as Python's
   analysis/plans.experiment_runs). */
export const recorded = (runs) => runs.filter((e) => e.counted || e.batch === "pilot");
/* Earlier work: an experiment whose every recorded run read archived data or ran under an earlier
   protocol. Worked out from the runs' own flags, so nothing is marked by hand; it is kept for the
   record and left out of the live list. */
export const outdated = (x) => {
  const runs = recorded(runsOf(x));
  return runs.length > 0 && runs.every((e) => e.archived || e.earlier_protocol);
};

export function progressOf(x) {
  if (ENDED.includes(x.status)) return { state: x.status, label: x.status };
  const runs = recorded(runsOf(x));
  const read = outcomesOf(x);
  if (x.group === "setup")
    return runs.length
      ? { state: "done", label: "ran", runs: runs.length }
      : { state: "todo", label: "not run" };
  if (read?.planned) {
    // Complete once every planned case has been read under every planned policy and stance.
    const state = read.trials >= read.planned.trials ? "done" : read.trials ? "running" : "todo";
    const parts = [...new Set(runs.map((e) => e.part).filter(Boolean))].sort();
    return {
      state,
      label: { done: "complete", running: "in progress", todo: "not started" }[state],
      cases: read.cases,
      planned: read.planned.cases,
      parts,
      runs: runs.length,
    };
  }
  return runs.length
    ? { state: "running", label: "in progress", runs: runs.length }
    : { state: "todo", label: "not started", planned: planOf(x)?.cases };
}

/* The experiments behind a question: those the direction file lists for it, else the live ones
   filed under it. */
function experimentsBehind(sub) {
  const listed = experiments().filter((x) => (sub.experiments || []).includes(x.id));
  if (listed.length) return listed;
  return experiments().filter(
    (x) => x.group === sub.id && !ENDED.includes(x.status) && !outdated(x),
  );
}

/* Where a question stands, one rule for the Overview and the Experiments list: answered once its
   Findings answer is from the protocol in use and every experiment behind it has finished; partly
   answered while an answer stands with work outstanding, or the answer is the earlier protocol's;
   running once an experiment has started; else not started. Provisional while the started
   experiments' expectations are drafts. */
export function questionState(sub) {
  const xs = experimentsBehind(sub);
  const states = xs.map((x) => progressOf(x).state);
  const started = states.some((s) => s !== "todo");
  const finished = xs.length > 0 && states.every((s) => s === "done" || ENDED.includes(s));
  const answered = !!(sub.findings && answers()[sub.findings]);
  const current = answered && answerIsCurrent(sub.findings);
  if (started && xs.some((x) => progressOf(x).state !== "todo" && expectationIsDraft(x)))
    return "provisional";
  if (current && finished) return "answered";
  if (answered) return "partly";
  if (started) return "running";
  return "todo";
}
