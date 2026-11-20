/* The experiments list: a map of the questions and where each stands, then each question's
   studies with the pilots that serve it (direction.toml `group` and `serves`), then the pilots
   that serve none, earlier work and ideas, folded. */

import { badge, cell, fold, num, table } from "../../components/blocks.js?v=29183e3c9a";
import { questionBadge } from "../../components/question-status.js?v=29183e3c9a";
import { answerIsCurrent, answers as findingsAnswers } from "../../data/answers.js?v=29183e3c9a";
import { byJudge } from "../../data/constants.js?v=29183e3c9a";
import {
  experimentHref,
  experiments,
  mainQuestions,
  subQuestions,
} from "../../data/experiments.js?v=29183e3c9a";
import { ENDED, outdated, progressOf, questionState } from "../../data/progress.js?v=29183e3c9a";
import { SITE } from "../../data/site.js?v=29183e3c9a";
import { esc } from "../../lib/dom.js?v=29183e3c9a";
import { pill } from "./progress.js?v=29183e3c9a";

/* The main questions a group of experiments bears on: its own sub-question's, and any other whose
   sub-questions rest on every experiment in the group (the policy runs answer leakage too). */
function questionsOf(sub, xs) {
  const ids = xs.map((x) => x.id);
  const covers = (m) =>
    m === sub.main ||
    (ids.length &&
      (m.sub || []).some((s) => ids.every((id) => (s.experiments || []).includes(id))));
  const titles = mainQuestions()
    .filter(covers)
    .map((m) => m.title);
  return titles.map((t, i) => (i ? t.toLowerCase() : t)).join(" and ");
}

/* One experiment as a row: its title, who judged it, its cases read of those planned, its status.
   What it found is on its own page. */
function row(x) {
  const p = progressOf(x);
  return [
    cell(`<a href="${experimentHref(x.id)}">${esc(x.title || x.id)}</a>`, "left"),
    esc(x.judge || "—"),
    num(
      p.planned
        ? `${p.cases || 0} / ${p.planned}`
        : p.runs
          ? `${p.runs} run${p.runs === 1 ? "" : "s"}`
          : "—",
    ),
    pill(p),
  ];
}
const rows = (xs) =>
  table([cell("Study", "left"), "Judge", num("Cases"), "Status"], xs.map(row), {
    cls: "left experiment-table",
  });
const folded = (title, n, body) =>
  fold(`${title} <span class="count">${n}</span>`, body, { cls: "quiet experiment-fold" });
const ran = (xs) => xs.filter((x) => progressOf(x).state === "done").length;

const counted = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : "");

function questionMap(groups) {
  const line = ({
    sub,
    studies,
    pilots,
  }) => `<tr><td class="experiment-kind">${esc(sub.main.title)}</td><td>${esc(sub.ask)}</td>
    <td>${questionBadge(questionState(sub))}</td><td class="muted small">${[counted(studies.length, "study", "studies"), counted(pilots.length, "pilot", "pilots")].filter(Boolean).join(", ")}</td></tr>`;
  return `<table class="experiment-map"><tbody>${groups.map(line).join("")}</tbody></table>`;
}

/* Follow-up questions from direction.toml: the planned and running first, ideas folded away. */
const FOLLOWUP = { planned: "next", idea: "idea", running: "running", done: "done" };
function followupList(fus) {
  const item = (f) =>
    `<li>${badge(esc(FOLLOWUP[f.status] || f.status), f.status)}<div><p>${esc(f.question)}</p><p class="muted small">${esc(f.tweak)}</p></div></li>`;
  const active = fus.filter((f) => f.status !== "idea");
  const ideas = fus.filter((f) => f.status === "idea");
  return `<ul class="followup-list">${active.map(item).join("")}</ul>${ideas.length ? fold(`${ideas.length} more ideas`, `<ul class="followup-list">${ideas.map(item).join("")}</ul>`, { cls: "quiet followup-more" }) : ""}`;
}

function questionSection({ sub, studies, pilots }, answers) {
  const so = sub.findings ? answers[sub.findings] : "";
  const panel = sub.panel || sub.findings;
  return `<section class="experiment-group"><header><span class="experiment-kind">${esc(questionsOf(sub, studies))}</span><h2>${esc(sub.ask)}</h2></header>
    ${studies.length ? rows(studies) : ""}
    ${so ? `<p class="experiment-answer"><span class="muted">${answerIsCurrent(sub.findings) ? "Answer now:" : "Answer under the earlier protocol:"}</span> ${so} <a href="${answerIsCurrent(sub.findings) ? "#/findings" : `#/findings/${panel}`}">Findings</a></p>` : ""}
    ${pilots.length ? folded(`Pilots: ${ran(pilots)} of ${pilots.length} ran`, pilots.length, rows(pilots)) : ""}</section>`;
}

export function experimentList() {
  const all = experiments();
  if (!all.length)
    return `<p class="empty">No experiments in <code>research/experiments</code>.</p>`;
  const open = all.filter((x) => !ENDED.includes(x.status));
  const live = open.filter((x) => !outdated(x));
  const earlier = open.filter(outdated);
  const groups = subQuestions()
    .map((sub) => ({
      sub,
      studies: live.filter((x) => x.group === sub.id).sort(byJudge((x) => x.judge)),
      pilots: live.filter((x) => x.group === "setup" && x.serves === sub.id),
    }))
    .filter((g) => g.studies.length || g.pilots.length);
  const answers = findingsAnswers();
  const setup = live.filter((x) => x.group === "setup" && !x.serves);
  const other = live.filter((x) => !x.group);
  const fus = (SITE.direction?.followup || []).filter((f) => f.status !== "done");
  return (
    questionMap(groups) +
    groups.map((g) => questionSection(g, answers)).join("") +
    (setup.length
      ? folded(`Other pilots: ${ran(setup)} of ${setup.length} ran`, setup.length, rows(setup))
      : "") +
    (other.length ? folded("Other", other.length, rows(other)) : "") +
    (earlier.length
      ? folded("Earlier work: archived data or an earlier protocol", earlier.length, rows(earlier))
      : "") +
    (fus.length ? folded("Ideas, not planned", fus.length, followupList(fus)) : "")
  );
}
