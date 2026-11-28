import type { LibraryPageData } from "./page-data-schema.ts";
import { SiteHeader } from "./site-header.tsrx";

export function Library({ content }: { content: LibraryPageData }) @{
  <>
    <title>{content.title}</title>
    <meta name="description" content={content.description} />
    <SiteHeader content={content} />
    <main id="content">
      <h1>{content.heading}</h1>
      <p class="introduction">{content.introduction}</p>
      {content.currentlyReading && (
        <section class="currently-reading" aria-labelledby="currently-reading-heading">
          <h2 id="currently-reading-heading">{content.currentlyReadingLabel}</h2>
          <ul class="book-lines" role="list">
            {content.currentlyReading.map((book) => (
              <li>
                <cite>{book.title}</cite>
                <span aria-hidden="true"> — </span>
                <span>{book.authors.map((author) => author.displayName).join(", ")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 class="books-heading" id="books-heading">
        {content.booksHeading}{" "}
        <span
          class="result-count"
          data-result-count
          data-result-count-label={content.resultCountLabel}
          data-matching-result-count-label={content.matchingResultCountLabel}
          data-matching-count-label={content.matchingCountLabel}
        >
          {String(content.books.length)}
        </span>
      </h2>
      <section
        class="library-controls"
        aria-labelledby="books-heading"
        data-library-controls
        hidden
      >
        <div class="library-search">
          <label for="library-search" class="visually-hidden">
            {content.searchLabel}
          </label>
          <div class="library-search-field">
            <svg aria-hidden="true" viewBox="0 0 16 16">
              <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" stroke-width="1.5" />
              <path
                d="m10.5 10.5 3.5 3.5"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
            <input
              type="search"
              id="library-search"
              data-library-search
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              placeholder={content.searchPlaceholder}
            />
            <button type="button" data-library-clear hidden>
              <span aria-hidden="true">×</span>
              <span class="visually-hidden">{content.clearSearchLabel}</span>
            </button>
          </div>
        </div>
        <div class="library-options">
          <fieldset>
            <legend class="visually-hidden">{content.showLabel}</legend>
            <div class="library-choices">
              <label class="library-choice">
                <input type="radio" name="library-show" value="all" checked />
                <span>{content.allBooksLabel}</span>
              </label>
              {content.books.some((book) => book.completionCount > 0) && (
                <label class="library-choice">
                  <input type="radio" name="library-show" value="read" />
                  <span>{content.readLabel}</span>
                </label>
              )}
              {content.books.some((book) => book.favorite) && (
                <label class="library-choice">
                  <input type="radio" name="library-show" value="favorites" />
                  <span>{content.favoritesLabel}</span>
                </label>
              )}
              {content.books.some((book) => book.nextRead) && (
                <label class="library-choice">
                  <input type="radio" name="library-show" value="next-reads" />
                  <span>{content.nextReadsLabel}</span>
                </label>
              )}
            </div>
          </fieldset>
          <fieldset class="library-order">
            <legend>{content.orderByLabel}</legend>
            <div class="library-choices">
              <label class="library-choice">
                <input type="radio" name="library-order" value="title" checked />
                <span>{content.titleOrderLabel}</span>
              </label>
              <label class="library-choice">
                <input type="radio" name="library-order" value="author" />
                <span>{content.authorOrderLabel}</span>
              </label>
            </div>
          </fieldset>
        </div>
      </section>
      <p
        class="visually-hidden"
        aria-live="polite"
        aria-atomic="true"
        data-library-announcement
      ></p>
      <ol class="book-list" data-book-list role="list">
        {content.books.map((book) => (
          <li
            data-search={[
              book.title,
              ...book.alternateTitles,
              ...book.authors.map((author) => author.displayName),
            ].join(" ")}
            data-views={[
              book.completionCount > 0 && "read",
              book.favorite && "favorites",
              book.nextRead && "next-reads",
            ]
              .filter(Boolean)
              .join(" ")}
            data-title={book.title}
            data-author-sort={book.authors[0].sortValue}
            data-book-id={book.id}
          >
            <cite>{book.title}</cite>
            <span aria-hidden="true"> — </span>
            <span>{book.authors.map((author) => author.displayName).join(", ")}</span>
            {book.tags.length > 0 && (
              <span class="book-tags">
                {book.tags.map((tag) => (
                  <span data-tag={tag.key}>{tag.label}</span>
                ))}
              </span>
            )}
            {book.reflections?.map((reflection) => (
              <blockquote>{reflection}</blockquote>
            ))}
          </li>
        ))}
      </ol>
      <p class="empty-state" data-library-empty hidden>
        {content.emptyStateLabel}
      </p>
    </main>
  </>;
}
