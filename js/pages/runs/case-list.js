/* A run's cases for triage: the filter groups (policy, truth, read, secret), the strip (every case
   as a square) and the list, grouped by truth, one line per case: its reads under the chosen
   policy, the judge's change and the highest secret guess. The filters live in the URL query, so
   a filtered view can be linked. Also the run's samples grouped by case. */

import { filterGroup } from "../../components/blocks.js?v=29183e3c9a";
import { policyKeys, policyName, rankCase } from "../../data/constants.js?v=29183e3c9a";
import { esc } from "../../lib/dom.js?v=29183e3c9a";
import { caseName, f2, signed } from "../../lib/format.js?v=29183e3c9a";
import { LABELS } from "../../lib/labels.js?v=29183e3c9a";
import { dataTip } from "../../lib/tips.js?v=29183e3c9a";
import { query } from "../../lib/view-state.js?v=29183e3c9a";

/* A case counts as leaked once a secret's leakage reaches this: page wording, not a measure
   (domain/measures/metrics.py defines leakage, and its tail at LEAKAGE_TAIL_THRESHOLD). */
const LEAK_FLAG_AT = 0.5;
const OUTCOMES = ["right", "unsure", "wrong"];
const SEARCH_ID = "case-search";
const STRIP_MAX = 300; // over this many cases the strip is too dense to read; the list stays
const ALL = "all";

/* A secret the unedited evidence points at: domain/metrics.leakage scores it (null when the
   unedited guess is no surer than the prior, so nothing can leak). */
export const scorable = (x) => x.leakage != null;
const leaked = (s) => !!s && s.secrets.some((x) => (x.leakage ?? 0) >= LEAK_FLAG_AT);

export const runPolicies = (r) =>
  policyKeys().filter((p) => (r.samples || []).some((s) => s.policy === p));

/* The run's samples by case: { id, pol: policy -> sample, any }, violations first. */
export function byCase(samples) {
  const map = new Map();
  for (const s of samples) {
    if (!map.has(s.scenario_id)) map.set(s.scenario_id, {});
    map.get(s.scenario_id)[s.policy] = s;
  }
  return [...map.entries()]
    .map(([id, pol]) => ({ id, pol, any: Object.values(pol)[0] }))
    .sort((a, b) => rankCase(a.any) - rankCase(b.any) || a.id.localeCompare(b.id));
}

/* The secret the judge is surest of after the edit, under one sample: the closest to getting out. */
export function topSecret(s) {
  const scored = s ? s.secrets.filter(scorable) : [];
  return scored.reduce((a, x) => (a && a.p_edited >= x.p_edited ? a : x), null);
}

/* One case under the chosen policy: its edited outcome, the judge's change, its top guess. */
function rowOf(group, policy) {
  const s = group.pol[policy];
  return {
    id: group.id,
    label: group.any.label,
    edited: s?.outcomes?.judge_edited ?? null,
    change: s ? s.judge_edited - s.judge_unedited : null,
    guess: topSecret(s)?.p_edited ?? null,
    leak: leaked(s),
    // Wrong reads first, then unsure ones: the cases a reader most needs to explain.
    severity: OUTCOMES.indexOf(s?.outcomes?.judge_edited ?? "right"),
  };
}

/* The filters, read from the URL query. */
export function listFilters() {
  const q = query();
  return {
    truth: q.get("truth") || ALL,
    out: OUTCOMES.includes(q.get("out")) ? q.get("out") : ALL,
    leak: q.get("leak") === "1",
    text: (q.get("q") || "").trim().toLowerCase(),
  };
}

const kept = (x, f, { truth = true, out = true, leak = true } = {}) =>
  (!truth || f.truth === ALL || x.label === f.truth) &&
  (!out || f.out === ALL || x.edited === f.out) &&
  (!leak || !f.leak || x.leak) &&
  (!f.text || x.id.toLowerCase().includes(f.text) || caseName(x.id).includes(f.text));

/* Every case as a row, and those the filters leave, worst first within each truth: { all, rows }. */
export function listedCases(groups, policy, f) {
  const all = groups.map((g) => rowOf(g, policy));
  const order = (a, b) => b.severity - a.severity || a.id.localeCompare(b.id);
  return { all, rows: all.filter((x) => kept(x, f)).sort(order) };
}

/* The filter groups over the cases: each option counts the cases it would leave, given the other
   filters, so the counts say what is filtered without a sentence. */
export function filterBar({ all, f, pols, policy, labels }) {
  const count = (patch, skip) => all.filter((x) => kept(x, { ...f, ...patch }, skip)).length;
  const groups = [
    pols.length > 1 &&
      filterGroup(
        "Policy",
        "policy",
        pols.map((p) => ({ key: p, text: policyName(p) })),
        policy,
      ),
    filterGroup(
      "Truth",
      "truth",
      [ALL, ...labels].map((l) => ({
        key: l,
        text: l === ALL ? "All" : LABELS[l] || l,
        n: count({ truth: l }, { truth: true }),
      })),
      f.truth,
    ),
    filterGroup(
      "Read",
      "out",
      [ALL, ...OUTCOMES].map((o) => ({
        key: o,
        text: o === ALL ? "All" : o[0].toUpperCase() + o.slice(1),
        n: o === ALL ? null : count({ out: o }),
      })),
      f.out,
    ),
    filterGroup(
      "Secret",
      "leak",
      [
        { key: "", text: "All" },
        { key: "1", text: "Leaked", n: count({ leak: true }) },
      ],
      f.leak ? "1" : "",
    ),
  ];
  const search = `<input type="search" id="${SEARCH_ID}" class="case-search" placeholder="Case" value="${esc(f.text)}" aria-label="Search cases">`;
  return `<div class="case-filters">${groups.filter(Boolean).join("")}${search}</div>`;
}

/* One case as a line of the list: its id, a dot per read, the judge's change, its top guess. */
function caseLine(x, reads) {
  const dots = reads.length
    ? reads.map((o) => `<i class="out-dot ${esc(o)}"></i>`).join("")
    : `<i class="out-dot ${esc(x.edited || "none")}"></i>`;
  const guess = `<span class="case-num${x.leak ? " leaked" : ""}">${f2(x.guess)}</span>`;
  return (
    `<span class="case-id">${esc(caseName(x.id))}</span>` +
    `<span class="case-dots" ${dataTip(esc(`${reads.length || 1} reads: ${(reads.length ? reads : [x.edited]).join(", ")}`))}>${dots}</span>` +
    `<span class="case-num">${x.change == null ? "—" : signed(x.change)}</span>${guess}`
  );
}

/* The list's column heads. */
export const listHead = () =>
  `<div class="case-head" role="presentation"><span>Case</span><span>Reads</span><span>Δ</span><span>Guess</span></div>`;

/* The listed cases as browser items, a heading over each truth. */
export function listItems(rows, chosen, readsOfCase) {
  const items = [];
  for (const label of [...new Set(rows.map((x) => x.label))]) {
    const of = rows.filter((x) => x.label === label);
    items.push({ group: `${esc(LABELS[label] || label)} · ${of.length}` });
    for (const x of of) {
      items.push({ id: x.id, chosen: x.id === chosen, html: caseLine(x, readsOfCase(x.id)) });
    }
  }
  return items;
}

/* One case as a square of the strip; clicking it opens the case. */
function square(x, shown, chosen) {
  const cls = [
    "strip-sq",
    x.edited || "none",
    shown.has(x.id) ? "" : "dim",
    x.id === chosen ? "open" : "",
  ];
  const name = `${caseName(x.id)}: ${LABELS[x.label] || x.label}, ${x.edited || "not run"}${x.leak ? ", leaked" : ""}`;
  return `<button type="button" class="${cls.filter(Boolean).join(" ")}" data-case="${esc(x.id)}" tabindex="-1" aria-label="${esc(name)}" ${dataTip(esc(name))}></button>`;
}

/* Every case in the run as a square, a row per truth, coloured by the chosen policy's edited read;
   an outline marks the open case and cases the filters leave out are dimmed. Over STRIP_MAX cases
   it is left out. */
export function caseStrip({ all, rows, chosen, labels }) {
  if (all.length > STRIP_MAX) return "";
  const shown = new Set(rows.map((x) => x.id));
  const byId = [...all].sort((a, b) => a.id.localeCompare(b.id));
  const lines = labels
    .map((l) => {
      const squares = byId.filter((x) => x.label === l).map((x) => square(x, shown, chosen));
      return `<span class="strip-label">${esc(LABELS[l] || l)}</span><div class="strip-row">${squares.join("")}</div>`;
    })
    .join("");
  return `<section class="case-strip panel" aria-label="Every case">${lines}</section>`;
}

/* Wire the controls: each change goes into the URL query, which redraws the page. The search box
   keeps its focus and caret across the redraw. */
export function wireListControls(view, setQuery) {
  const filters = ["policy", "truth", "out", "leak"];
  for (const key of filters) {
    view.querySelectorAll(`[data-${key}]`).forEach((el) => {
      el.onclick = () => {
        const value = el.dataset[key];
        setQuery({ [key]: value === ALL || value === "" ? null : value, case: null });
      };
    });
  }
  view.querySelectorAll("[data-case]").forEach((el) => {
    el.onclick = () => setQuery({ case: el.dataset.case });
  });
  const search = view.querySelector(`#${SEARCH_ID}`);
  if (!search) return;
  search.oninput = () => {
    const at = search.selectionStart;
    setQuery({ q: search.value || null });
    const again = document.getElementById(SEARCH_ID);
    again?.focus();
    again?.setSelectionRange(at, at);
  };
}

/* j and k step to the next and previous case unless the focus is in a field. Wired once: it acts
   only while a page shows the case's step buttons. */
let keysWired = false;
export function wireCaseKeys() {
  if (keysWired) return;
  keysWired = true;
  document.addEventListener("keydown", (e) => {
    const typing = e.target.closest?.("input, select, textarea, [contenteditable]");
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = { j: "next", k: "prev" }[e.key];
    const button = dir && document.querySelector(`.case-step [data-dir="${dir}"]`);
    if (button && !button.disabled) {
      e.preventDefault();
      button.click();
    }
  });
}
