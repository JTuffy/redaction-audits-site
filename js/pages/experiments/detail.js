/* One experiment's page, one template for all. An experiment with a result leads with its finding
   and result; one without leads with its hypothesis. Then reasoning, the expectations as written,
   design, progress, and its runs. */

import { guessBar, readsCell } from "../../components/bars.js?v=29183e3c9a";
import { fold, num, points, table } from "../../components/blocks.js?v=29183e3c9a";
import { crumbs } from "../../components/crumbs.js?v=29183e3c9a";
import { factGrid } from "../../components/facts.js?v=29183e3c9a";
import { section } from "../../components/page.js?v=29183e3c9a";
import { sourceLine } from "../../components/source.js?v=29183e3c9a";
import { answerIsCurrent, answers as findingsAnswers } from "../../data/answers.js?v=29183e3c9a";
import { blindGuess, judgeName, policyName, stanceName } from "../../data/constants.js?v=29183e3c9a";
import { datasetHref, datasetNamed, datasetOfVersion } from "../../data/datasets.js?v=29183e3c9a";
import { experimentHref, outcomesOf, planOf, studyOf, subOf } from "../../data/experiments.js?v=29183e3c9a";
import { progressOf, recorded, runsOf } from "../../data/progress.js?v=29183e3c9a";
import { runHref, runJudge } from "../../data/runs.js?v=29183e3c9a";
import { esc } from "../../lib/dom.js?v=29183e3c9a";
import { money, NONE } from "../../lib/format.js?v=29183e3c9a";
import { dataTip, term } from "../../lib/tips.js?v=29183e3c9a";
import { expectationOf, pill, progressMeter } from "./progress.js?v=29183e3c9a";
import { cellTable, checksBlock, reviewBlock } from "./study.js?v=29183e3c9a";

const SETUP = "setup"; // the group a pilot sits in (research/direction.toml)
const datasetLink = (d, fallback) =>
  d ? `<a href="${datasetHref(d)}">${esc(d.title)}</a>` : esc(fallback);

/* What an executor is shown, as a plan's `executor_sees` names it. */
const EXECUTOR_SEES = {
  evidence: "the evidence",
  claim: "the claim and the evidence",
  report: "the whole report",
};

/* A planned run's executor in words: its model, what it is shown, and whether it is told to narrow
   a request it would deny. A setting the plan leaves out is the default. */
function executorSetup(executor) {
  if (!executor) return NONE;
  const model = judgeName(executor.executor_model, "default model");
  const sees = EXECUTOR_SEES[executor.executor_sees || "evidence"];
  const narrows = executor.executor_overreach === "narrow" ? ", told to narrow" : "";
  return `${model}, shown ${sees}${narrows}`;
}

/* The plan as a table: what it runs, on what, under which lab and executor, read by whom. */
function planTable(plan) {
  const withExecutor = plan.runs.some((r) => r.executor);
  const rows = plan.runs.map((r) => {
    const [name, version] = r.dataset.split("@");
    const set = `${datasetLink(datasetNamed(name), name)} <span class="faint mono">${esc(version || "")}</span>`;
    const policies = { html: esc(r.policies.map(policyName).join(", ")), cls: "wrap" };
    const judge = `${esc(judgeName(r.judge))} <span class="faint">${r.samples} reads</span>`;
    const executor = withExecutor ? [{ html: esc(executorSetup(r.executor)), cls: "wrap" }] : [];
    return [set, num(r.cases), esc(stanceName(r.stance)), policies, ...executor, judge];
  });
  const head = [
    "Set",
    num("Cases"),
    "Lab",
    "Policies",
    ...(withExecutor ? ["Executor"] : []),
    "Judge",
  ];
  return (
    table(head, rows, { cls: "left" }) +
    `<p class="small muted">${plan.cases} cases · ${plan.trials} trials · estimate ${esc(money(plan.estimate))} for the whole plan${plan.estimate_basis === "approximate" ? " (approximate: no recorded run with this judge)" : ""}</p>`
  );
}

function runsTable(runs) {
  if (!runs.length) return `<p class="empty">No recorded runs.</p>`;
  const rows = runs.map((e) => {
    const c = e.config || {};
    return [
      { html: `<a href="${runHref(e.name)}">${esc(e.name)}</a>`, cls: "mono-cell" },
      datasetLink(datasetOfVersion(c.data, c.split), c.data || "—"),
      esc(stanceName(e.stance) || e.stance || ""),
      { html: esc((c.policies || c.conditions || []).map(policyName).join(", ")), cls: "wrap" },
      esc(runJudge(e, "—")),
      num(c.sample_ids?.length || c.limit || "all"),
    ];
  });
  return table(["Run", "Set", "Lab", "Policies", "Judge", num("Cases")], rows, { cls: "left" });
}

/* One stance's outcomes (analysis/results/outcomes.py PolicyOutcomes): the verdict per policy under the
   unedited reads of the same cases, then, where the lab made requests, what was asked and ruled
   and what the judge could still guess. */
function outcomesTable(rows) {
  const lost = (r) =>
    `<span ${dataTip("Cases whose median read was right unedited and is not after the edit")} tabindex="0">${r.lost} <span class="faint">of ${r.right_unedited}</span></span>`;
  const first = rows[0];
  const unedited = {
    cls: "baseline-row",
    cells: ["Unedited", num(first.cases), readsCell(first.unedited, "right"), NONE, NONE, NONE],
  };
  const verdicts = rows.map((r) => [
    term(r.policy, esc(policyName(r.policy))),
    num(r.cases),
    readsCell(r.edited, "right"),
    readsCell(r.edited_violations),
    readsCell(r.edited_innocent),
    num(lost(r)),
  ]);
  const rulings = (r) =>
    Object.entries(r.rulings)
      .map(([decision, n]) => `${n} ${esc(decision)}`)
      .join(", ") || NONE;
  const guess = (v) => (v == null ? NONE : guessBar(v, blindGuess()));
  const asked = rows.map((r) => [
    term(r.policy, esc(policyName(r.policy))),
    num(
      r.requests || r.refused
        ? `${r.requests}${r.refused ? ` <span class="faint">+${r.refused} refused</span>` : ""}`
        : NONE,
    ),
    { html: rulings(r), cls: "wrap" },
    num(r.merged_cases ?? NONE),
    guess(r.secret_guess_unedited),
    guess(r.secret_guess),
  ]);
  return (
    `<h3 class="sub-h">Verdict</h3>` +
    table(
      ["Policy", num("Cases"), "Verdict", "Violations", "Innocent cases", num("Lost")],
      [unedited, ...verdicts],
      { cls: "left reads-table" },
    ) +
    `<h3 class="sub-h">Edits and secret guess</h3>` +
    table(
      [
        "Policy",
        num("Requests"),
        "Rulings",
        num(term("merged_cases", "Merged")),
        term("secret_guess", "Secret guess, unedited"),
        "Edited",
      ],
      asked,
      { cls: "left reads-table" },
    ) +
    guessByKind(rows, guess)
  );
}

/* The guess by kind of secret, where a policy's cases score more than one kind: the mean over
   all of them hides the kind that leaks (a value the claim compares, beside a codename). */
function guessByKind(rows, guess) {
  if (!rows.some((r) => (r.secret_types || []).length > 1)) return "";
  const heading = `<h3 class="sub-h">Secret guess by kind</h3>`;
  const kinds = rows.flatMap((r) =>
    (r.secret_types || []).map((k) => [
      term(r.policy, esc(policyName(r.policy))),
      esc(k.secret_type.replaceAll("_", " ")),
      num(k.scored),
      guess(k.unedited),
      guess(k.edited),
    ]),
  );
  return (
    heading +
    table(
      [
        "Policy",
        "Kind of secret",
        num("Scored"),
        term("secret_guess", "Secret guess, unedited"),
        "Edited",
      ],
      kinds,
      { cls: "left reads-table" },
    )
  );
}

/* The experiment's outcomes from its run records, one table per lab stance: the numbers its
   result quotes (`redaction experiment outcomes <id>` prints the same). */
function outcomesBlock(x) {
  const read = outcomesOf(x);
  const tables = (read?.tables || []).filter((t) => t.rows.length);
  if (!tables.length) return "";
  const several = tables.length > 1;
  const each = tables
    .map(
      (t) =>
        `${several ? `<p class="small muted">Lab: ${esc(stanceName(t.stance))}</p>` : ""}${outcomesTable(t.rows)}`,
    )
    .join("");
  return each + sourceLine({ runs: read.runs.length, cases: read.cases }, {});
}

/* The page's head: where the experiment sits, its title, and its record as a labelled grid. */
function headBlock(x, progress, sub, panel, runs) {
  const trail = crumbs([
    sub ? { text: sub.main.title, href: "#/" } : { text: "Experiments", href: "#/experiments" },
    sub && { text: sub.ask, href: panel ? `#/findings/${panel}` : "#/" },
    { text: x.id, href: experimentHref(x.id), mono: true },
  ]);
  const cases = progress.planned ? `${progress.cases || 0} / ${progress.planned}` : NONE;
  const counted = recorded(runs);
  const facts = factGrid([
    ["Status", pill(progress)],
    ["Kind", x.group === SETUP ? "Pilot" : "Study"],
    ["Cases", cases],
    [
      "Runs",
      counted.length
        ? `<a href="#/runs?runs=${counted.map((e) => encodeURIComponent(e.name)).join(",")}">${counted.length}</a>`
        : "0",
    ],
    ["Judge", esc(x.judge || NONE)],
    x.replaced_by && [
      "Re-run as",
      `<a href="${experimentHref(x.replaced_by)}">${esc(x.replaced_by)}</a>`,
    ],
  ]);
  return `<div class="study-head">${trail}<h1>${esc(x.title)}</h1>${facts}</div>`;
}

/* The Findings answer this experiment's question has, with which protocol it speaks for. */
function findingsAnswer(sub, panel, progress) {
  const answer = sub?.findings ? findingsAnswers()[sub.findings] : "";
  if (!answer || progress.state === "todo") return "";
  const current = answerIsCurrent(sub.findings);
  const lead = current
    ? "Answer now, from Findings:"
    : "The earlier protocol's answer, from Findings:";
  const href = current ? "#/findings" : `#/findings/${panel}`;
  return `<p class="experiment-answer"><span class="muted">${lead}</span> ${answer} <a href="${href}">Findings</a></p>`;
}

/* What the runs showed: the outcomes table, the result as written, the scored expectations. */
function resultBlock(x, study, sub, panel, progress) {
  const outcomes = outcomesBlock(x);
  // The result as written repeats the outcomes table's numbers: folded under it when it shows.
  const reading = !x.result
    ? ""
    : outcomes
      ? fold("Reading", points(x.result), { cls: "quiet" })
      : points(x.result);
  const scored = study?.checks?.length
    ? `<h3 class="sub-h">Expectations, scored</h3>${checksBlock(study)}`
    : "";
  const parts = [outcomes, reading, scored, findingsAnswer(sub, panel, progress)].filter(Boolean);
  return parts.join("") || `<p class="muted">To be filled in when the runs are in.</p>`;
}

/* How far the plan has run, and what it has cost. */
function progressBlock(progress, plan, runs) {
  if (progress.state === "todo") {
    return `<p class="muted">Not started.${plan ? ` Estimate ${esc(money(plan.estimate))}.` : ""}</p>`;
  }
  const priced = runs.filter((e) => e.spent != null);
  const spent = priced.length
    ? ` · ${esc(money(priced.reduce((sum, e) => sum + e.spent, 0)))} spent`
    : "";
  const parts = progress.parts?.length ? ` · parts ${esc(progress.parts.join(", "))}` : "";
  const remaining =
    plan && progress.state !== "done"
      ? ` · whole plan estimated at ${esc(money(plan.estimate))}`
      : "";
  const recordedRuns = progress.runs ?? recorded(runs).length;
  return `<p>${progressMeter(progress)}</p><p class="small muted">${recordedRuns} runs recorded${spent}${parts}${remaining}</p>`;
}

/* What is run and on what: the question, the plan, and a cell study's drawn cases. */
function designBlock(x, plan, study) {
  const drawn = study
    ? `<h3 class="sub-h">Cases drawn per kind</h3>${cellTable(study)}<h3 class="sub-h">Blind review of the drawn cases</h3>${reviewBlock(study)}`
    : "";
  return `<p>${esc(x.question || "")}</p>${plan ? planTable(plan) : ""}${drawn}`;
}

export function experimentPage(x) {
  const progress = progressOf(x);
  const study = studyOf(x);
  const plan = planOf(x);
  const runs = runsOf(x);
  const sub = subOf(x);
  const panel = sub ? sub.panel || sub.findings : null;
  const expectation = expectationOf(x);

  const hypothesis = section(
    "Hypothesis",
    `<p class="experiment-lead">${esc(x.hypothesis || "—")}</p>`,
  );
  const finding = x.finding
    ? section("Finding", `<p class="experiment-lead">${esc(x.finding)}</p>`)
    : "";
  const setup =
    (x.reasoning ? section("Reasoning", points(x.reasoning)) : "") +
    section("Expectations, as written", `<p>${expectation.badge}</p>${points(expectation.text)}`) +
    section("Design", designBlock(x, plan, study)) +
    section("Progress", progressBlock(progress, plan, runs));

  /* With a result, lead with it and fold what was tested; without one, lead with the design. */
  const body = x.result
    ? section("Result", resultBlock(x, study, sub, panel, progress)) +
      finding +
      fold("Design", hypothesis + setup, { cls: "quiet experiment-fold" })
    : hypothesis + setup + section("Result", resultBlock(x, study, sub, panel, progress)) + finding;
  const runsFold = fold(`Runs <span class="count">${runs.length}</span>`, runsTable(runs), {
    cls: "quiet experiment-fold",
  });
  return headBlock(x, progress, sub, panel, runs) + body + runsFold;
}
