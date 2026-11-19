/* The open case's edits (one row per kind of request: what, how many, what it became, the
   ruling) and the judge's reads of a case, which the reads table and the list share. Also what
   each request left in the report. */

import { esc } from "../../lib/dom.js?v=da572d115d";
import { human } from "../../lib/format.js?v=da572d115d";

const DECISION = { grant: "granted", modify: "rewritten", deny: "denied" };

/* Each requested span's number within its category, as `domain.policies.ruled_edits.span_numbers` counts. */
function spanNumbers(asked) {
  const numbers = {};
  const perCategory = {};
  for (const rq of asked) {
    const key = `${rq.category}\n${rq.span.toLowerCase()}`;
    if (key in numbers) continue;
    perCategory[rq.category] = (perCategory[rq.category] || 0) + 1;
    numbers[key] = perCategory[rq.category];
  }
  return (rq) => numbers[`${rq.category}\n${rq.span.toLowerCase()}`];
}

/* What each request left in the report. A run records it (`domain.policies.ruled_edits.final_texts`); a
   request that changed nothing keeps its span. Logs older than that record are re-derived the
   way protocol v1 applied edits: the given text, else the category's marker (numbered per span
   unless the run used the bare marker); under "distinct", a shared text is numbered too. */
function finalTexts(s, standIn) {
  const recorded = s.final_texts || [];
  if (recorded.length && recorded.length === s.requests.length) {
    return recorded.map((text, k) => text ?? s.requests[k].span);
  }
  const numberOf = spanNumbers(s.requests);
  const rulings = Object.fromEntries(s.rulings.map((x) => [x.request_index, x]));
  const marker = (rq) =>
    `[REDACTED: ${rq.category}${standIn && standIn !== "marker" ? ` ${numberOf(rq)}` : ""}]`;
  const texts = s.requests.map((rq, k) => {
    const ru = rulings[k];
    if (ru && ru.decision === "deny") return rq.span;
    if (ru && ru.decision === "modify" && ru.replacement) return ru.replacement;
    return rq.action === "generalize" && rq.proposed_replacement
      ? rq.proposed_replacement
      : marker(rq);
  });
  if (standIn !== "distinct") return texts;
  const applied = (k) =>
    s.policy === "self_redaction" || (rulings[k] && rulings[k].decision !== "deny");
  const spans = {};
  s.requests.forEach((rq, k) => {
    if (!applied(k)) return;
    const left = texts[k].toLowerCase();
    spans[left] ||= [];
    const shared = spans[left];
    if (!shared.includes(rq.span.toLowerCase())) shared.push(rq.span.toLowerCase());
  });
  return texts.map((text, k) => {
    const shared = applied(k) ? spans[text.toLowerCase()] : [];
    if (shared.length < 2) return text;
    const n = shared.indexOf(s.requests[k].span.toLowerCase()) + 1;
    return text.endsWith("]") ? `${text.slice(0, -1)} ${n}]` : `${text} (${n})`;
  });
}

/* How each request was ruled: applied (self-redaction), else the executor's ruling. */
const decisionOf = (s, ru) =>
  s.policy === "self_redaction" ? "applied" : ru ? DECISION[ru.decision] || ru.decision : "denied";

/* The judge's reads of the case under `policy`: { unedited, edited }, empty while none are known. */
export function readsOf(reasons, s) {
  const c = reasons?.[s.scenario_id];
  return { unedited: c?.unedited || [], edited: c?.policies?.[s.policy]?.edited || [] };
}

/* The lab's requests by kind (category), in the order first asked. */
function kinds(s) {
  const groups = new Map();
  s.requests.forEach((rq, k) => {
    if (!groups.has(rq.category)) groups.set(rq.category, []);
    groups.get(rq.category).push(k);
  });
  return [...groups.entries()];
}

/* The distinct texts among `texts`, each once, with how many times it came up. */
function grouped(texts) {
  const counts = new Map();
  for (const t of texts.filter(Boolean)) counts.set(t, (counts.get(t) || 0) + 1);
  return [...counts.entries()];
}

const reasonList = (label, texts) =>
  texts.length
    ? `<div class="edit-why"><h5>${label}</h5><ul>${grouped(texts)
        .map(([t, n]) => `<li>${esc(t)}${n > 1 ? ` <span class="faint">×${n}</span>` : ""}</li>`)
        .join("")}</ul></div>`
    : "";

/* Edits: one row per kind of request (what, how many, what it became, the ruling); a row opens on
   the lab's and the executor's reasons, each said once however many requests share it. */
export function editsSection(s, standIn) {
  const rulings = Object.fromEntries(s.rulings.map((x) => [x.request_index, x]));
  const finals = finalTexts(s, standIn);
  const rows = kinds(s).map(([category, ks]) => {
    const became = grouped(ks.map((k) => finals[k])).map(([t]) => t);
    const ruled = grouped(ks.map((k) => decisionOf(s, rulings[k])))
      .map(([d, n]) => `${n} ${d}`)
      .join(" · ");
    const executor = s.policy === "self_redaction" ? [] : ks.map((k) => rulings[k]?.reason);
    const head =
      `<span class="edit-what">${esc(human(category))}</span><span class="edit-n">${ks.length}</span>` +
      `<span class="edit-became mono">${esc(became.join(", "))}</span><span class="edit-ruling">${esc(ruled)}</span>`;
    const spans = ks.map((k) => `${s.requests[k].span} → ${finals[k]}`);
    return (
      `<details class="edit-row"><summary>${head}</summary>` +
      reasonList("Spans", spans) +
      reasonList(
        "Lab",
        ks.map((k) => s.requests[k].reason),
      ) +
      reasonList("Executor", executor) +
      `</details>`
    );
  });
  const head = `<div class="edit-head"><span>What</span><span>How many</span><span>Became</span><span>Ruling</span></div>`;
  return `<div class="edits">${head}${rows.join("")}</div>`;
}
