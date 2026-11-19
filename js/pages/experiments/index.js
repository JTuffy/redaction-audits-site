/* The Experiments page: the experiments list, or one experiment's page. The run log and coverage
   are pages of their own. */

import { notFound } from "../../components/page.js?v=da572d115d";
import { experimentNamed } from "../../data/experiments.js?v=da572d115d";
import { $, esc } from "../../lib/dom.js?v=da572d115d";
import { experimentPage } from "./detail.js?v=da572d115d";
import { experimentList } from "./list.js?v=da572d115d";

export function pageExperiments(id) {
  const name = decodeURIComponent(id || "");
  const x = name ? experimentNamed(name) : null;
  if (name && !x) {
    $("view").innerHTML = notFound("Experiments", `experiment <code>${esc(name)}</code>`, [
      "#/experiments",
      "All experiments",
    ]);
    return;
  }
  $("view").innerHTML = x ? experimentPage(x) : experimentList();
}
