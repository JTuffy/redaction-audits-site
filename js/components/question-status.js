/* A question's status (data/progress.questionState) as a badge, the same on the Overview and the
   Experiments list. */

import { term } from "../lib/tips.js?v=29183e3c9a";
import { badge } from "./blocks.js?v=29183e3c9a";

const LABEL = {
  answered: "Answered",
  partly: "Partly answered",
  running: "Running",
  todo: "Not started",
};

export function questionBadge(state) {
  if (state === "provisional") return term("provisional", badge("Provisional", "draft"));
  return badge(LABEL[state], state === "todo" ? "" : state);
}
