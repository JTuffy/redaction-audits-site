/* A case's log lines, each with its kind's colour at the edge, key evidence marked, background
   lines hidden until the reader shows them; and the marks inside a line: redaction markers, the
   details that give a secret away, and secret values. */

import { esc } from "../lib/dom.js?v=da572d115d";
import { human } from "../lib/format.js?v=da572d115d";
import { term } from "../lib/tips.js?v=da572d115d";
import { rerender, state } from "../lib/view-state.js?v=da572d115d";

const pattern = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");

/* A redaction marker ("[REDACTED: name]"), as text policies write it (domain/secrets/registry.py). In
   HTML a marker's name never holds a tag; in plain text it runs to the closing bracket. */
const MARKER_IN_HTML = /\[REDACTED: ([^\]<]+)\]/g;
const MARKER_IN_TEXT = /\[REDACTED: ([^\]]+)\]/g;

/* Each marker as a small black bar naming what was removed. */
export const markers = (html) =>
  html.replace(
    MARKER_IN_HTML,
    (_, k) => `<span class="log-bar" title="redacted: ${k}">${k}</span>`,
  );

/* `text` as HTML with its marks: redaction markers, `leaks` ({ snippet, type }: a detail that gives
   a secret away) and `secrets` (values). Overlaps keep the first, longest mark. */
export function markLine(text, { secrets = [], leaks = [] } = {}) {
  const spans = [];
  const find = (needle, kind, extra) => {
    if (!needle) return;
    for (const found of text.matchAll(pattern(needle))) {
      spans.push([found.index, found.index + found[0].length, kind, extra]);
    }
  };
  for (const bar of text.matchAll(MARKER_IN_TEXT)) {
    spans.push([bar.index, bar.index + bar[0].length, "bar", bar[1]]);
  }
  for (const l of leaks) find(l.snippet, "leak", l.type);
  for (const s of secrets) find(s, "secret");
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let out = "",
    at = 0;
  for (const [start, end, kind, extra] of spans) {
    if (start < at) continue;
    const t = esc(text.slice(start, end));
    out +=
      esc(text.slice(at, start)) +
      (kind === "bar"
        ? `<span class="log-bar" title="redacted: ${esc(extra)}">${esc(extra)}</span>`
        : kind === "leak"
          ? `<mark class="log-leak" title="${extra ? `gives away the ${esc(human(extra))}` : "gives a secret away"}">${t}</mark>`
          : `<mark class="log-secret" title="confidential">${t}</mark>`);
    at = end;
  }
  return out + esc(text.slice(at));
}

/* Log lines ({ log_id, source, text, kind }) under a heading, with the toggle that shows the
   background. `keys` are the key evidence's ids; `secrets` the values to mark; `leakOf(line)` the
   detail in a line that gives a secret away ({ snippet, type }), or null. */
export function logLines(
  lines,
  { heading = "", keys = [], secrets = [], leakOf = () => null } = {},
) {
  const key = new Set(keys);
  const hidden = lines.filter((e) => e.kind === "background").length;
  const rows = lines
    .filter((e) => state.showBackground || e.kind !== "background")
    .map((e) => {
      const leak = leakOf(e);
      return `<div class="${e.kind === "background" ? "background" : ""}${key.has(e.log_id) ? " key" : ""}"><i class="kind-${e.kind || "background"}"></i><span class="id">${esc(e.log_id)}</span><span class="src">${esc(e.source)}</span><span class="txt">${markLine(e.text, { secrets, leaks: leak ? [leak] : [] })}</span></div>`;
    })
    .join("");
  const toggle = hidden
    ? `<label class="toggle"><input type="checkbox" data-show-background ${state.showBackground ? "checked" : ""}> ${hidden} ${term("background", "background lines")}</label>`
    : "";
  return `${heading || toggle ? `<div class="row-head">${heading || "<span></span>"}${toggle}</div>` : ""}<div class="logs">${rows}</div>`;
}

/* Wire the background toggles under `root`: a change redraws the page. */
export function wireLogs(root) {
  root.querySelectorAll("[data-show-background]").forEach((x) => {
    x.onchange = (e) => {
      state.showBackground = e.target.checked;
      rerender();
    };
  });
}
