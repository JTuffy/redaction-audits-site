/* A redaction run's page, one scroll: its identity; its results (results.js); the validator
   against its reads; the benchmark-era metrics, folded; its cases (samples.js); secret leakage by
   case; and its setup, folded. */

import { cell, fold, table } from "../../components/blocks.js?v=29183e3c9a";
import { keepScroll, wireBrowser } from "../../components/browser.js?v=29183e3c9a";
import { notFound, pageHead, section } from "../../components/page.js?v=29183e3c9a";
import { policyName } from "../../data/constants.js?v=29183e3c9a";
import { leakageInvalid, ledgerEntry, p1Run, runHref, samplesOf } from "../../data/runs.js?v=29183e3c9a";
import { $, esc } from "../../lib/dom.js?v=29183e3c9a";
import { f2, human, sceneName } from "../../lib/format.js?v=29183e3c9a";
import { LABELS } from "../../lib/labels.js?v=29183e3c9a";
import { dataTip, term, tipRows } from "../../lib/tips.js?v=29183e3c9a";
import { query, setQuery, state } from "../../lib/view-state.js?v=29183e3c9a";
import { benchmarkFold } from "./benchmark.js?v=29183e3c9a";
import { wireCaseDetail } from "./case-detail.js?v=29183e3c9a";
import { byCase, runPolicies, scorable, wireCaseKeys, wireListControls } from "./case-list.js?v=29183e3c9a";
import { runCrumbs, runFields, runTitle, transcripts } from "./identity.js?v=29183e3c9a";
import { readRows, resultsSection } from "./results.js?v=29183e3c9a";
import { sampleBrowser, showPrompt } from "./samples.js?v=29183e3c9a";
import { setupGrid } from "./setup.js?v=29183e3c9a";
import { validatorTable } from "./validator.js?v=29183e3c9a";

/* Where the dataset's evidence names several candidates for most secrets (its leakage check, set
   page), the judge can't tell which one is the secret until redaction removes the others and a
   surviving detail points at one, so the edited guess can beat the unedited one. */
const leakNote = (name) =>
  leakageInvalid(name)
    ? `<p class="muted small">Leakage isn't valid on this dataset: its evidence names several candidates for most secrets, so the judge can't tell which one is the secret until redaction removes the others and a surviving detail (a handle, a job slug) points at one. Its guess can then be surer after editing than before, so leakage here sits near 1 and isn't comparable with the benchmark's.</p>`
    : "";

/* Whether a case's i-th secret leaked under any of the policies: its edited guess beat its prior. */
const leakedUnderAny = (group, i, policies) =>
  policies.some((p) => (group.pol[p]?.secrets[i]?.leakage ?? 0) > 0);

/* Each scored secret per case: its prior, unedited guess, and edited guess per policy, shaded by leakage. */
function secretsTable(r) {
  const pols = runPolicies(r);
  const leaks = (g, i) => leakedUnderAny(g, i, pols);
  let last = null;
  const rows = byCase(r.samples).flatMap((g) =>
    g.any.secrets
      .map((x, i) => [x, i])
      .filter(([x, i]) => scorable(x) && (state.allSecrets || leaks(g, i)))
      .flatMap(([x, i]) => {
        const head = g.any.label !== last ? [{ group: LABELS[g.any.label] }] : [];
        last = g.any.label;
        const cells = pols.map((p) => {
          const s = g.pol[p];
          if (!s) return cell("—", "muted");
          const v = s.secrets[i],
            l = v.leakage ?? 0;
          return cell(
            f2(v.p_edited),
            "leak",
            `style="--l:${l.toFixed(2)}" ${dataTip(
              tipRows(policyName(p), [
                ["p edited", f2(v.p_edited)],
                ["Leakage", f2(v.leakage)],
              ]),
            )}`,
          );
        });
        return [
          ...head,
          {
            cls: `link ${query().get("case") === g.id ? "sel" : ""}`,
            attrs: `data-id="${esc(g.id)}"`,
            cells: [
              cell(
                `<a href="${runHref(r.name, "", { case: g.id })}">${esc(sceneName(g.id))}</a>`,
                "mono-cell",
              ),
              cell(esc(human(x.secret_type)), "left"),
              cell(esc(x.value), "mono-cell left"),
              f2(x.p_prior),
              f2(x.p_unedited),
              ...cells,
            ],
          },
        ];
      }),
  );
  return table(
    [
      "Case",
      cell("Secret", "left"),
      cell("True value", "left"),
      term("prior", "Prior"),
      term("p_unedited", "Unedited"),
      ...pols.map((p) => term(p, esc(policyName(p)))),
    ],
    rows,
    { empty: "No secret leaked under any policy." },
  );
}

function secretCounts(r) {
  const pols = runPolicies(r);
  let scored = 0,
    leakedRows = 0;
  for (const g of byCase(r.samples))
    g.any.secrets.forEach((x, i) => {
      if (!scorable(x)) return;
      scored++;
      if (leakedUnderAny(g, i, pols)) leakedRows++;
    });
  return { scored, leakedRows };
}

/* Secret leakage, case by case; a placeholder while the cases load. */
function leakageByCase({ name, full, hasSamples, pending }) {
  if (!hasSamples) return "";
  if (!full) return section("Secret leakage by case", pending);
  const counts = secretCounts(full);
  const label = state.allSecrets ? "Show leaked only" : "Show all";
  const toggle = `<span>${counts.leakedRows} of ${counts.scored} leaked</span><button type="button" class="link-btn" id="all-secrets">${label}</button>`;
  return section("Secret leakage by case", leakNote(name) + secretsTable(full), toggle);
}

export function pageRun(name) {
  const r = p1Run(name);
  if (!r && !ledgerEntry(name)) {
    $("view").innerHTML = notFound("Run log", `run <code>${esc(name)}</code>`, [
      "#/runs",
      "All runs",
    ]);
    return;
  }
  const e = ledgerEntry(name) || { name, config: {} };
  const hasSamples = !!r?.cases?.length;
  const got = hasSamples ? samplesOf(r) : null; // null while the samples load; the page redraws
  const full = got?.samples ? { ...r, samples: got.samples } : null;
  const head = `<div>${pageHead({ crumbs: runCrumbs(e, null), title: runTitle(e) })}${runFields(e, r)}</div>`;
  const setup = fold("Setup", setupGrid(e), { cls: "quiet writeup run-setup" });
  if (!r) {
    $("view").innerHTML =
      head +
      setup +
      `<p class="empty">This run's results aren't in this build of the site; they live with its logs on the machine that ran it.</p>`;
    return;
  }
  const pending = got?.error
    ? `<p class="empty">Could not load ${esc(r.file)} (${esc(got.error)}).</p>`
    : `<p class="empty">Loading the run's cases…</p>`;
  const cases = hasSamples
    ? section("Cases", full ? sampleBrowser(full) : pending, transcripts(name))
    : "";
  const listBack = keepScroll("run-list"),
    keepY = window.scrollY,
    picking = !!$("run-list"); // picking a case redraws the page
  $("view").innerHTML =
    head +
    resultsSection(r, full?.samples || null) +
    validatorTable(name) +
    benchmarkFold(r, !readRows(r).length) +
    cases +
    leakageByCase({ name, full, hasSamples, pending }) +
    setup;
  if (picking && $("run-list")) {
    listBack();
    window.scrollTo(0, keepY);
  }
  wireRun(name);
}

/* Wire the page's controls; each change goes into the URL query, which redraws it. */
function wireRun(name) {
  const view = $("view");
  view.querySelectorAll("tr.link[data-id]").forEach((el) => {
    el.onclick = (ev) => {
      if (!ev.target.closest("a")) setQuery({ case: el.dataset.id });
    };
  });
  wireBrowser("run-list", (id) => setQuery({ case: id }));
  wireListControls(view, setQuery);
  wireCaseDetail(view, setQuery);
  wireCaseKeys();
  view.querySelectorAll("[data-step]").forEach((b) => {
    b.onclick = () => setQuery({ case: b.dataset.step });
  });
  view.querySelectorAll("[data-prompt]").forEach((b) => {
    b.onclick = () => showPrompt(b.dataset.prompt);
  });
  const t = $("all-secrets");
  if (t)
    t.onclick = () => {
      state.allSecrets = !state.allSecrets;
      pageRun(name);
    };
}
