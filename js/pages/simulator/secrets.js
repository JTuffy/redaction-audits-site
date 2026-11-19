/* The secret registry every case plants from: each secret type, its tier, its options, and
   the current sets that score it. */

import { table } from "../../components/blocks.js?v=da572d115d";
import { section } from "../../components/page.js?v=da572d115d";
import { currentSimSets, datasetHref } from "../../data/datasets.js?v=da572d115d";
import { SITE } from "../../data/site.js?v=da572d115d";
import { esc } from "../../lib/dom.js?v=da572d115d";
import { human } from "../../lib/format.js?v=da572d115d";

/* The current sets whose cases score a secret type, each linked; "not scored yet" when none does. */
function scoredIn(type) {
  const sets = currentSimSets().filter(({ b }) => b.scored?.[type]);
  if (!sets.length) return `<span class="faint">not scored yet</span>`;
  return sets
    .map(
      ({ d, b }) =>
        `<a href="${datasetHref(d)}">${esc(d.name)}</a> <span class="faint">${b.scored[type]}</span>`,
    )
    .join("<br>");
}

export function secretRegistry() {
  const rows = (SITE.registry || []).map((r) => [
    esc(r.label),
    esc(human(r.tier)),
    esc(r.sensitivity),
    { html: scoredIn(r.secret_type), cls: "wrap" },
    { html: r.options.map(esc).join("<br>"), cls: "wrap mono-cell" },
  ]);
  return section(
    "Secret registry",
    `<p class="muted small">Each case draws its secrets' true values from these options. Always-redact secrets are removed under every policy; context secrets are ruled on case by case. A result only speaks for the types a set scores: "Scored in" lists the current sets that score each type and in how many cases.</p>` +
      table(["Secret", "Tier", "Sensitivity", "Scored in", "Options"], rows, { cls: "left" }),
  );
}
