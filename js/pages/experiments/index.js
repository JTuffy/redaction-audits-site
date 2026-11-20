/* The Experiments page: the experiments list, or one experiment's page. The run log and coverage
   are pages of their own. */

import { notFound } from "../../components/page.js?v=29183e3c9a";
import { experimentNamed } from "../../data/experiments.js?v=29183e3c9a";
import { $, esc } from "../../lib/dom.js?v=29183e3c9a";
import { experimentPage } from "./detail.js?v=29183e3c9a";
import { experimentList } from "./list.js?v=29183e3c9a";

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
