/* How an experiment's progress and its expectations read on its pages: the status pill, the cases
   meter, the expectation's badge. Where it stands is data/progress.js. */

import { meter } from "../../components/bars.js?v=da572d115d";
import { badge } from "../../components/blocks.js?v=da572d115d";
import { DRAFT_EXPECTATION } from "../../data/experiments.js?v=da572d115d";
import { esc } from "../../lib/dom.js?v=da572d115d";

export const pill = (p) => badge(esc(p.label), p.state);
export const progressMeter = (p) =>
  p.planned
    ? `${meter(p.cases, p.planned)}<span class="small muted">${p.cases || 0} / ${p.planned} cases</span>`
    : "";

/* The expectation's status, and its text without the status prefix. */
export function expectationOf(x) {
  const t = String(x.expectation || "");
  const draft = t.match(DRAFT_EXPECTATION);
  if (draft)
    return { badge: badge("draft, not yet approved", "draft"), text: t.slice(draft[0].length) };
  if (/^Written .*before any run/.test(t))
    return { badge: badge("written before any run", "pass"), text: t };
  if (/^Drafted .*before any run; approved .*after the runs/.test(t))
    return { badge: badge("drafted before the runs, approved after", "partly"), text: t };
  return { badge: t ? badge("written after the first runs") : "", text: t || "None written." };
}
