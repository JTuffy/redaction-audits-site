/* A page's head (crumbs, title, sub line, purpose), its titled sections, and the page for an id
   the site doesn't hold. */

import { crumbs as trail } from "./crumbs.js?v=29183e3c9a";

/* `crumbs` is a list of breadcrumb items (components/crumbs.js); `title`, `sub` and `purpose` are
   HTML. `facts` is the page's record in one line, [label, HTML] pairs; a falsy pair is skipped. */
export function pageHead({ crumbs, title, sub, facts, purpose }) {
  return `<div class="page-head">
    ${crumbs ? trail(crumbs) : ""}
    <h1>${title}</h1>
    ${sub ? `<div class="sub">${sub}</div>` : ""}
    ${facts ? factLine(facts) : ""}
    ${purpose ? `<p class="purpose">${purpose}</p>` : ""}
  </div>`;
}

const factLine = (facts) =>
  `<dl class="facts">${facts
    .filter(Boolean)
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join("")}</dl>`;

/* The page for an id the site doesn't hold: `what` names it (HTML), `back` is [href, text]. */
export const notFound = (title, what, [href, text]) =>
  `${pageHead({ title })}<p class="empty">No ${what} in this build. <a href="${href}">${text}</a></p>`;

export function section(title, body, aside = "") {
  return `<section><header><h2>${title}</h2>${aside ? `<div class="aside">${aside}</div>` : ""}</header>${body}</section>`;
}
