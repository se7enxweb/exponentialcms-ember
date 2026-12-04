# Changelog

## 1.0.0 (not released yet)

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
