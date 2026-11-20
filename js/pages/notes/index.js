/* Notes: an index of the markdown pages under docs/notes, the glossary and the paper, and each
   page on its own, with its sections beside it. The long write-ups other pages fold under them
   (Validator: pipeline.md; Harness: protocol.md) stay off the index. */

import { noteArticle } from "../../components/note.js?v=29183e3c9a";
import { pageHead } from "../../components/page.js?v=29183e3c9a";
import { staleNote } from "../../components/stale.js?v=29183e3c9a";
import { codeHref } from "../../data/links.js?v=29183e3c9a";
import { notePages } from "../../data/notes.js?v=29183e3c9a";
import { countedSince } from "../../data/runs.js?v=29183e3c9a";
import { $, esc } from "../../lib/dom.js?v=29183e3c9a";
import { glossary } from "./glossary.js?v=29183e3c9a";

/* Notes another page shows; the index leaves them out. */
const SHOWN_ELSEWHERE = new Set(["protocol", "pipeline"]);

/* A note's job: the first line under its title (each doc states its job there). */
const jobOf = (page) =>
  (page.markdown || "")
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("#"))
    ?.replace(/[`*]/g, "") || "";

/* The pages Notes holds, in the build's order (publish/site/content.NOTES_PAGES). Archived notes
   stay in the repo (docs/notes/archive/), not on the site. */
const pagesShown = () => [
  ...notePages().filter((p) => !SHOWN_ELSEWHERE.has(p.slug) && !p.archived),
  { slug: "glossary", title: "Glossary", markdown: "", render: glossary },
];

function index(pages) {
  const item = (href, title, job) =>
    `<li><a href="${href}">${esc(title)}</a>${job ? `<span>${esc(job)}</span>` : ""}</li>`;
  const items = pages.map((p) => item(`#/notes/${p.slug}`, p.title, jobOf(p)));
  return `${pageHead({ title: "Notes" })}<ul class="note-index">${items.join("")}${item("#/paper", "Paper", "")}</ul>`;
}

export function pageNotes(arg) {
  const pages = pagesShown();
  const [slug, anchor] = String(arg || "").split("/");
  const page = slug && pages.find((p) => p.slug === slug);
  if (!page) {
    $("view").innerHTML = index(pages);
    return;
  }
  const { html, scroll } = noteArticle(page, {
    base: `#/notes/${page.slug}`,
    anchor,
    link: codeHref,
  });
  $("view").innerHTML = staleNote(page.edited, countedSince(page.edited), "This page") + html;
  scroll();
}
