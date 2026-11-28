import { Schema } from "effect";
import {
  EquivalentTranslationSchema,
  makeEquivalentTranslationSchema,
} from "./equivalent-translation.ts";

const countLabel = (...placeholders: ReadonlyArray<string>) =>
  Schema.NonEmptyString.pipe(
    Schema.check(
      Schema.makeFilter(
        (value) => placeholders.every((placeholder) => value.includes(`{${placeholder}}`)),
        {
          expected: `text containing ${placeholders.map((placeholder) => `{${placeholder}}`).join(" and ")}`,
        },
      ),
    ),
  );

const ResultCountTranslationSchema = makeEquivalentTranslationSchema(countLabel("count"));
const MatchingResultCountTranslationSchema = makeEquivalentTranslationSchema(
  countLabel("matching", "total"),
);

export const SiteContentSchema = Schema.Struct({
  navigation: Schema.Struct({
    home: EquivalentTranslationSchema,
    library: EquivalentTranslationSchema,
    primaryLabel: EquivalentTranslationSchema,
    skipLabel: EquivalentTranslationSchema,
    currentLanguageLabel: EquivalentTranslationSchema,
    switchLanguageLabel: EquivalentTranslationSchema,
  }),
  languages: Schema.Struct({
    en: Schema.NonEmptyString,
    pt: Schema.NonEmptyString,
  }),
  root: Schema.Struct({
    title: Schema.NonEmptyString,
    description: Schema.NonEmptyString,
    heading: EquivalentTranslationSchema,
    introduction: EquivalentTranslationSchema,
  }),
  socialPreview: Schema.Struct({ alt: EquivalentTranslationSchema }),
  missingPage: Schema.Struct({
    title: EquivalentTranslationSchema,
    heading: EquivalentTranslationSchema,
    description: EquivalentTranslationSchema,
    homeLabel: EquivalentTranslationSchema,
  }),
  library: Schema.Struct({
    heading: EquivalentTranslationSchema,
    description: EquivalentTranslationSchema,
    introduction: EquivalentTranslationSchema,
    currentlyReading: EquivalentTranslationSchema,
    searchLabel: EquivalentTranslationSchema,
    searchPlaceholder: EquivalentTranslationSchema,
    clearSearchLabel: EquivalentTranslationSchema,
    showLabel: EquivalentTranslationSchema,
    allBooksLabel: EquivalentTranslationSchema,
    readLabel: EquivalentTranslationSchema,
    orderByLabel: EquivalentTranslationSchema,
    titleOrderLabel: EquivalentTranslationSchema,
    authorOrderLabel: EquivalentTranslationSchema,
    resultCountLabel: ResultCountTranslationSchema,
    matchingResultCountLabel: MatchingResultCountTranslationSchema,
    booksHeading: EquivalentTranslationSchema,
    matchingCountLabel: MatchingResultCountTranslationSchema,
    emptyStateLabel: EquivalentTranslationSchema,
    favorite: EquivalentTranslationSchema,
    rereading: EquivalentTranslationSchema,
    readOnce: EquivalentTranslationSchema,
    readTimes: EquivalentTranslationSchema,
    favorites: EquivalentTranslationSchema,
    nextReads: EquivalentTranslationSchema,
    viewLibrary: EquivalentTranslationSchema,
  }),
});

export type SiteContent = typeof SiteContentSchema.Type;
