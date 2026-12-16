# Changelog

## 1.0.3 (2026-12-10)

- Updated: Published from GitHub Actions with npm provenance: the package page on npmjs.com links the commit
  and the workflow run that built this version. The code is the same as in 1.0.2.

## 1.0.2 (2026-12-09)

The first release on npm. The GitHub tag v1.0.0 marks an earlier state of this work and was never published
to npm; everything since the start of the package is listed here.

- Updated: `expRichText()` treats a `headingOffset` that is not a finite number (NaN, Infinity) as 0 and a fraction as
  its whole part, so a template value can no longer produce an `<hNaN>` element; headings stay within h1 to h6.
- Updated: `expRichText()` is tested with `links`, the field `links` of the GraphQL answer (the development pin of
  `@exponentialcms/richtext` moved to the version that has it); the documentation shows it, and describes the helpers
  as the equivalent of the `RichText` and `ExpImage` components of the other packages, with `loading="lazy"`.
- Updated: README to the common structure of the packages (install with peers, quick start, API reference,
  configuration, errors, runtime compatibility that names only what CI runs, security, related packages);
  Exponential 6.0.15 or later (main) is the version it needs.
- Updated: The license expression is `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`, in that order everywhere.
  LICENSING.md explains the choice, the texts are in the root (LICENSE-*) and in LICENSES/ with REUSE.toml, so
  GitHub and npm both detect the licenses.
- Added: CONTRIBUTING.md, and the release workflow: a tag `v<version>` on main publishes the package to npm with
  provenance after the release gates (metadata, license, docs, npm pack contents, publint, Are the types wrong?).
- Added: `load()` takes a `signal` (`LoadOptions.signal`) that cancels its request, for example when the visitor leaves
  the route; a cancelled answer is never stored, and a signalled load never shares its request with other loads.
- Updated: documentation: a guide per topic, deep dives on the store, live updates and template helpers, an API
  reference generated from TSDoc with an example for every export, and 10 runnable examples against a mock site;
  CI checks every code block of the documentation and runs the examples.
- Added: `expRichText()`, `expImageSrc()` and `expImageAttributes()`: plain-function template helpers for escaped rich
  text HTML and safe image attributes.
- Added: `createExponentialStore()`: a store for route model hooks keyed by document and variables, one request for
  loads at once, invalidation by cache tags, answers from before a change never stored, a size bound and an optional
  time to live.
- Added: `subscribeToChanges()` and `changesDocument()`: live invalidation of the store over a subscription to the
  content events of the site.
- Added: `stableKey()`.
