# Changelog

## 1.0.0 (not released yet)

- Added: `expRichText()`, `expImageSrc()` and `expImageAttributes()`: plain-function template helpers for escaped rich
  text HTML and safe image attributes.
- Added: `createExponentialStore()`: a store for route model hooks keyed by document and variables, one request for
  loads at once, invalidation by cache tags, answers from before a change never stored, a size bound and an optional
  time to live.
- Added: `subscribeToChanges()` and `changesDocument()`: live invalidation of the store over a subscription to the
  content events of the site.
- Added: `stableKey()`.
