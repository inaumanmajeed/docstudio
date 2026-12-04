# 0048 Locale with Unicode extensions

## Status

Accepted for phase 7. Relaxes one pattern of the template schema, which stays at version 1.0.0 because every locale that was valid stays valid.

## Context

`config.locale` drives the number, date and currency formatters and the document language. The schema pattern required every subtag after the language to be 2 to 8 characters, so a Unicode extension such as `-u-nu-arab` (the one letter singleton `u`) was rejected with `SCHEMA_VIOLATION`. With the plain `ar` and `ur` locales the runtime prints Latin digits, so a document had no way to choose Arabic-Indic or extended Arabic-Indic digits (`validation/phase-7/s2-script-text`, flaw register F-07). A malformed tag that passed the pattern, such as `en-u`, made every formatter return nothing without any diagnostic.

## Decision

- The pattern allows subtags of 1 to 8 characters, so singletons and extensions such as `ar-u-nu-arab`, `ur-u-nu-arabext` and `ar-SA-u-nu-latn` validate.
- Configuration resolution checks the final locale with `Intl.getCanonicalLocales`. A tag the runtime rejects produces a `SCHEMA_VIOLATION` warning at `/config/locale` (or `/application/locale`) and the engine default `en` is used, so formatting never fails silently.
- The document language attribute accepts the longer tags, so an Arabic document with a numbering system keeps `lang="ar-u-nu-arab"`.
- The default numbering system of a plain `ar` or `ur` is not changed. It follows the runtime's locale data, and a template that wants a specific system states it in the tag.

## Consequences

- A template written for 1.0.0 behaves the same. A template that needs digit shapes now has a standard way to ask for them.
- Output for a locale still depends on the ICU data of the runtime, which the documentation states.
