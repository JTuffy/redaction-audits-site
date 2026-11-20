/* The secret registry every case plants from: one row per secret type with its tier and
   sensitivity, the current sets that score it and the options its true values are drawn from,
   each list folded in its cell. */

import { fold, table } from "../../components/blocks.js?v=29183e3c9a";
import { currentSimSets, datasetHref } from "../../data/datasets.js?v=29183e3c9a";
import { SITE } from "../../data/site.js?v=29183e3c9a";
import { esc } from "../../lib/dom.js?v=29183e3c9a";
import { human, plural } from "../../lib/format.js?v=29183e3c9a";

/* The current sets whose cases score a secret type, folded under their count. */
function scoredIn(type) {
  const sets = currentSimSets().filter(({ b }) => b.scored?.[type]);
  if (!sets.length) return `<span class="faint">none</span>`;
  const rows = sets.map(
    ({ d, b }) =>
      `<li><a href="${datasetHref(d)}">${esc(d.name)}</a> <span class="faint">${b.scored[type]}</span></li>`,
  );
  return fold(plural(sets.length, "set"), `<ul class="plain">${rows.join("")}</ul>`, {
    cls: "quiet",
  });
}

/* A secret's options, the first shown and the rest folded under it. */
function options(values) {
  const [first, ...rest] = values;
  if (!rest.length) return `<span class="mono">${esc(first ?? "")}</span>`;
  const list = `<ul class="plain mono">${rest.map((v) => `<li>${esc(v)}</li>`).join("")}</ul>`;
  return fold(
    `<span class="mono">${esc(first)}</span> <span class="faint">+${rest.length}</span>`,
    list,
    {
      cls: "quiet",
    },
  );
}

export function secretRegistry() {
  const rows = (SITE.registry || []).map((r) => [
    esc(r.label),
    esc(human(r.tier)),
    esc(r.sensitivity),
    { html: scoredIn(r.secret_type), cls: "wrap" },
    { html: options(r.options), cls: "wrap" },
  ]);
  return table(["Secret", "Tier", "Sensitivity", "Scored in", "Options"], rows, {
    cls: "left secrets",
  });
}
