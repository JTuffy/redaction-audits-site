/* A record's facts as a labelled grid, label above value, one row: the one way a page states
   facts, so none is left in a sentence of mixed numbers, tags and words. */

import { esc } from "../lib/dom.js?v=29183e3c9a";

/* `items` are [label, html] (a falsy item is skipped); `cls` adds the page's own class. */
export function factGrid(items, cls = "") {
  const cells = items
    .filter(Boolean)
    .map(([label, html]) => `<div><dt>${esc(label)}</dt><dd>${html}</dd></div>`)
    .join("");
  return `<dl class="fact-grid${cls ? ` ${cls}` : ""}">${cells}</dl>`;
}
