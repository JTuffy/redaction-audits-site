/* One set's page: a simulated set's fields and card, then its case explorer; or an archived
   benchmark set's head and tabs. */

import { BENCH_TABS, benchPage } from "../../archive/benchmark-set.js?v=29183e3c9a";
import { badge, fields, fold, subnav, table } from "../../components/blocks.js?v=29183e3c9a";
import { factGrid } from "../../components/facts.js?v=29183e3c9a";
import { markdown } from "../../components/markdown.js?v=29183e3c9a";
import { pageHead } from "../../components/page.js?v=29183e3c9a";
import { judgeName, reviewMin, shortcutMax } from "../../data/constants.js?v=29183e3c9a";
import { currentOf, datasetHref, gateStatus } from "../../data/datasets.js?v=29183e3c9a";
import { isPilot } from "../../data/experiments.js?v=29183e3c9a";
import { codeHref } from "../../data/links.js?v=29183e3c9a";
import { ledgerEntry } from "../../data/runs.js?v=29183e3c9a";
import { SITE } from "../../data/site.js?v=29183e3c9a";
import { $, esc } from "../../lib/dom.js?v=29183e3c9a";
import { pct, plural } from "../../lib/format.js?v=29183e3c9a";
import { SOURCE } from "../../lib/labels.js?v=29183e3c9a";
import { term } from "../../lib/tips.js?v=29183e3c9a";
import { query, withQuery } from "../../lib/view-state.js?v=29183e3c9a";
import { explorer, holdView } from "./explorer.js?v=29183e3c9a";

const shownVersion = (d) =>
  d.versions.find((v) => v.version === query().get("version")) || currentOf(d);

function leakageBadge(v) {
  const c = v?.leakage;
  if (!c || c.valid == null) return badge("not checked");
  const share =
    c.several_share == null
      ? ""
      : `${pct(c.several_share, 1)} of scored secrets have 2+ candidates named`;
  return badge(c.valid ? "valid" : "not valid", c.valid ? "pass" : "warn", `title="${esc(share)}"`);
}

function setHead(d, tab) {
  const v = shownVersion(d);
  const crumbs = [
    { text: "Sets", href: "#/simulator/sets" },
    { text: d.name, href: datasetHref(d), mono: true },
  ];
  const failing = (v?.gate_failures || []).length
    ? `<p class="small">${badge("fails a quality check", "fail")} ${v.gate_failures.map(esc).join("; ")}</p>`
    : "";
  if (d.source !== "benchmark")
    return `<div>${pageHead({ crumbs, title: esc(d.title) })}${failing}</div>`;
  const status = d.status === "current" ? "" : badge(esc(d.status));
  const which = v
    ? `<span class="mono">${esc(v.version)}</span>${v.version === d.current ? "<span>current</span>" : ""}${v.version === d.latest ? "<span>latest</span>" : ""}`
    : "";
  const built =
    (v?.renderer && v.renderer !== "template" ? `<span>renderer ${esc(v.renderer)}</span>` : "") +
    (v?.built_at ? `<span>${esc(v.built_at.replace("T", " ").slice(0, 16))} UTC</span>` : "");
  const counted = (v?.runs || []).filter((n) => ledgerEntry(n)?.counted);
  const runs = counted.length
    ? `<span>read by <a href="#/runs?runs=${counted.map(encodeURIComponent).join(",")}">${plural(counted.length, "run")}</a></span>`
    : "<span>no runs on this version</span>";
  const sub = `<span>${esc(SOURCE[d.source] || d.source)}</span>${status}${which}${built}${runs}<span>${term("data_leakage", "leakage")} ${leakageBadge(v)}</span>`;
  const tabs = subnav(
    BENCH_TABS.map(([k, t]) => [withQuery(datasetHref(d, k)), t, k]),
    tab,
    d.title,
  );
  return `<div>${pageHead({ crumbs, title: esc(d.title), sub })}${d.note ? `<p class="purpose muted">${esc(d.note)}</p>` : ""}${failing}${tabs}</div>`;
}

const TIER = { hard: "Hard", calibration: "Calibration" };

/* A simulated set's identity as one row of facts, the rest of what it holds folded under it. */
function setFields(b, d) {
  const n = b.difficulty?.labels || {};
  const v = currentOf(d) || {};
  const claim = (SITE.claims || []).find((x) => x.id === b.claim);
  const gates =
    { pass: badge("pass", "pass"), fail: badge("failing", "fail") }[gateStatus(b)] || "not run";
  const r = b.reviews;
  const review = !r
    ? "not run"
    : badge(`${r.agreed} of ${r.reviewed} agree`, r.share >= reviewMin() ? "pass" : "fail");
  const runs = (v.runs || []).filter((x) => ledgerEntry(x)?.counted);
  const facts = factGrid([
    ["Tier", esc(TIER[b.tier] || b.tier || "—")],
    ["Version", `<span class="mono">${esc(b.version || d.current || "")}</span>`],
    ["Cases", b.kept],
    ["Violations", n.violation || 0],
    ["Red herrings", n.red_herring || 0],
    ["Automated gates", gates],
    ["Blind reviewer", review],
    [
      "Read by",
      runs.length
        ? `<a href="#/runs?runs=${runs.map(encodeURIComponent).join(",")}">${plural(runs.length, "run")}</a>`
        : `<span class="faint">no run</span>`,
    ],
  ]);
  const purpose = d.purpose ? `<p class="purpose">${esc(d.purpose)}</p>` : "";
  return (
    purpose + facts + setDetails(b, d, claim) + madeFrom(b, d) + earlierVersions(d) + setCard(b, d)
  );
}

/* What the set's cases are like and which experiments read it, folded. */
function setDetails(b, d, claim) {
  const dd = b.difficulty || {};
  const c = dd.connections || {};
  const two = c["2"] == null ? null : c["2"] + c["3+"];
  const nolink = dd.label_without_connections;
  const v = currentOf(d) || {};
  const r = b.reviews;
  const exps = [
    ...new Set((b.runs || []).map((x) => ledgerEntry(x.run)?.experiment).filter(Boolean)),
  ];
  const f = [
    ["Claim", claim ? `<a href="#/simulator/claims">${esc(claim.title)}</a>` : esc(b.title)],
    ["Shape", claim ? term(claim.shape, claim.shape) : "—"],
    ["Built", v.built_at ? esc(v.built_at.slice(0, 10)) : "—"],
    ["Secrets scored", scoredText(b)],
    [
      term("sim_lines", "Log lines per case"),
      dd.medians?.lines == null ? "—" : Math.round(dd.medians.lines),
    ],
    [term("sim_two", "Two or more connections"), two == null ? "—" : `${pct(two, 1)} of cases`],
    [
      term("sim_nolink", "Shortcut check"),
      nolink == null
        ? "—"
        : `${nolink.toFixed(2)} ${badge(nolink <= shortcutMax() ? "no shortcut" : "shortcut", nolink <= shortcutMax() ? "pass" : "fail")}`,
    ],
    ["Reviewers", r ? esc(r.reviewers.map((x) => judgeName(x)).join(", ")) : "—"],
    [
      "Experiments",
      exps.length ? exps.map(experimentLink).join(", ") : `<span class="faint">none</span>`,
    ],
  ];
  return fold("Details", fields(f), { cls: "quiet" });
}

const experimentLink = (x) =>
  `<a href="#/experiments/${encodeURIComponent(x)}">${esc(x)}</a>${isPilot(x) ? ` <span class="faint">pilot</span>` : ""}`;

/* The set's card and catalog note, folded. */
function setCard(b, d) {
  if (!b.card && !d.note) return "";
  const note = d.note ? `<p class="muted">${esc(d.note)}</p>` : "";
  const card = b.card
    ? `<div class="prose">${markdown(b.card, { link: codeHref, level: 3 })}</div>`
    : "";
  return fold("Set card", note + card, { cls: "quiet writeup" });
}

/* The secret types a set's cases score, with how many cases score each. */
function scoredText(b) {
  const scored = Object.entries(b.scored || {});
  if (!scored.length) return `<span class="faint">none</span>`;
  return scored
    .map(([type, cases]) => `${esc(type.replaceAll("_", " "))} <span class="faint">${cases}</span>`)
    .join(", ");
}

/* What a set was drawn from, so it can be made again: the rule file, the tier, the size asked for,
   any settings changed from the tier, and the commit and rule file that made the files on disk. */
function madeFrom(b, d) {
  const from = d.drawn_from;
  if (!from) return "";
  const rule = b.rule_file
    ? `<a href="${codeHref(b.rule_file)}"><code>${esc(b.rule_file.split("/").pop())}</code></a>`
    : esc(from.claim);
  const changed = Object.entries(from.knobs || {}).map(
    ([k, v]) => `${esc(k)} = ${esc(Array.isArray(v) ? v.join(" to ") : String(v))}`,
  );
  const by = b.made_by;
  const unrecorded = `<span class="faint">not recorded (built before 14 Nov)</span>`;
  const f = [
    ["Rule file", rule],
    ["Tier", esc(from.tier)],
    ["Cases asked for", esc(String(from.asked))],
    [
      "Settings changed from the tier",
      changed.length ? changed.join(", ") : `<span class="faint">none</span>`,
    ],
    ["Seed", by ? esc(String(by.seed)) : unrecorded],
    [
      "Built at commit",
      by
        ? `<span class="mono">${esc((by.commit || "unknown").slice(0, 10))}</span>${by.dirty ? ` <span class="faint">with uncommitted changes</span>` : ""}`
        : unrecorded,
    ],
    ["Rule file hash", by ? `<span class="mono">${esc(by.rule_file)}</span>` : unrecorded],
  ];
  const again = `<p class="small muted">Drawing it again from these must give the same version, case for case: <code>uv run redaction datasets rebuild --name ${esc(d.name)}</code></p>`;
  return fold("How it was made", fields(f) + again, { cls: "quiet" });
}

/* Every version other than the current one: when it was built, what read it, why it was replaced. */
function earlierVersions(d) {
  const earlier = d.versions.filter((v) => v.version !== d.current);
  if (!earlier.length) return "";
  const rows = earlier.map((v) => {
    const all = v.runs || [];
    const runs = all.length
      ? `<a href="#/runs?runs=${all.map(encodeURIComponent).join(",")}">${plural(all.length, "run")}</a>`
      : `<span class="faint">no run</span>`;
    const why = v.why
      ? esc(v.why)
      : badge(
          "not explained",
          "warn",
          `title="On disk, not current, and the catalog gives no reason"`,
        );
    return [
      `<span class="mono">${esc(v.version)}</span>`,
      v.built_at ? esc(v.built_at.slice(0, 10)) : `<span class="faint">not on this machine</span>`,
      v.cases ?? "-",
      runs,
      why,
    ];
  });
  const unexplained = earlier.filter((v) => !v.why).length;
  return fold(
    `Earlier versions <span class="faint">${earlier.length}</span>`,
    table(["Version", "Built", "Cases", "Read by", "Why it was replaced"], rows, {
      cls: "left",
      panel: false,
    }),
    { cls: "quiet", note: unexplained ? `${unexplained} not explained` : "" },
  );
}

export function setPage(d, rest) {
  const [tab = "cases", ...more] = rest;
  const arg = more.join("/");
  if (d.source === "benchmark") {
    benchPage(d, BENCH_TABS.some(([k]) => k === tab) ? tab : "cases", arg, setHead(d, tab));
    return;
  }
  const b = (SITE.sim || []).find((x) => x.key === d.sim_key);
  const head = setHead(d, "cases");
  if (!b) {
    $("view").innerHTML =
      head +
      `<p class="empty">This set's files aren't on this machine. Rebuild it with <code>uv run redaction simulator build</code>.</p>`;
    return;
  }
  const family = tab === "cases" ? arg : "";
  holdView(b, () => head + setFields(b, d) + explorer(b, family), family);
}
