import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";

const siteCss = await readFile("dist/assets/site.css", "utf8");

for (const siteLanguage of ["en", "pt"]) {
  test(`/${siteLanguage}/library lists all 153 Books once ordered by title without JavaScript`, async () => {
    const html = await readFile(`dist/${siteLanguage}/library/index.html`, "utf8");

    const listing = html.slice(html.indexOf('<ol class="book-list"'));
    const titles = [...listing.matchAll(/<li[^>]*><cite>([^<]+)<\/cite>/g)].map(
      (match) => match[1],
    );
    assert.equal(titles.length, 153);
    const collator = new Intl.Collator(siteLanguage === "en" ? "en-GB" : "pt-PT");
    assert.deepEqual(
      titles,
      titles.toSorted((a, b) => collator.compare(a, b)),
    );
    assert.doesNotMatch(html, /data-octane/i);
  });

  test(`/${siteLanguage}/library highlights Currently reading while keeping those Books in the listing`, async () => {
    const html = await readFile(`dist/${siteLanguage}/library/index.html`, "utf8");

    const heading = siteLanguage === "en" ? "Currently reading" : "A ler";
    assert.match(
      html,
      new RegExp(`<h2[^>]*>${heading}</h2>(?:(?!</section>).)*<cite>Beleza</cite>`, "s"),
    );
    const listing = html.slice(html.indexOf('<ol class="book-list"'));
    assert.match(listing, /<cite>Beleza<\/cite>/);
  });

  test(`/${siteLanguage}/library tags Book lines, keyed so the active filter's tag can hide`, async () => {
    const html = await readFile(`dist/${siteLanguage}/library/index.html`, "utf8");

    const [favorite, read] = siteLanguage === "en" ? ["Favourite", "Read"] : ["Favorito", "Lido"];
    assert.match(html, new RegExp(`<span data-tag="favorites">${favorite}</span>`));
    assert.match(html, new RegExp(`<span data-tag="read">${read}</span>`));
    assert.doesNotMatch(html, /In collection|Na coleção/);
    assert.ok(
      siteCss.includes(`[name="library-show"]:not([value="all"]):checked) [data-tag="read"]`),
      "Read tag shows only under All",
    );
    for (const filter of ["favorites", "next-reads"]) {
      assert.ok(
        siteCss.includes(`[value="${filter}"]:checked) [data-tag="${filter}"]`),
        `${filter} filter hides its own tag`,
      );
    }
  });

  test(`/${siteLanguage}/library keeps browsing controls hidden without JavaScript and embeds browser data`, async () => {
    const html = await readFile(`dist/${siteLanguage}/library/index.html`, "utf8");

    assert.match(html, /<section class="library-controls"[^>]*hidden/);
    assert.ok(
      html.indexOf('document.documentElement.classList.add("enhanced")') <
        html.indexOf('<section class="library-controls"'),
      "enhancement must be known before controls render",
    );
    assert.match(
      siteCss,
      /\.enhanced \.library-controls\[hidden\] \{\s*display: flex !important;\s*\}/,
    );
    assert.match(html, /<input type="search"[^>]*data-library-search/);
    assert.match(html, /<fieldset[^>]*><legend[^>]*>[^<]+<\/legend>/);
    assert.match(html, /<input type="radio" name="library-show" value="all" checked/);
    assert.match(html, /<input type="radio" name="library-order" value="title" checked/);
    assert.match(html, /<input type="radio" name="library-order" value="author"/);
    assert.match(html, /<input type="radio" name="library-show" value="read"/);
    assert.match(html, /<input type="radio" name="library-show" value="favorites"/);
    assert.doesNotMatch(html, /value="in-collection"/);
    assert.doesNotMatch(html, /<input type="radio" name="library-show" value="next-reads"/);
    assert.match(
      html,
      new RegExp(
        `<h2 class="books-heading"[^>]*>${siteLanguage === "en" ? "Books" : "Livros"} <span class="result-count"[^>]*>153</span></h2>`,
      ),
    );
    assert.match(
      html,
      /<li data-search="Ballad for Sophie Juan Cavia Filipe Melo" data-views="read" data-title="Ballad for Sophie" data-author-sort="Juan Cavia"/,
    );
    assert.match(html, /<script type="module" src="\/assets\/library\.js"><\/script>/);
    assert.match(
      html,
      new RegExp(
        `<link rel="canonical" href="https://duarteesteves\\.com/${siteLanguage}/library"`,
      ),
    );
  });
}
