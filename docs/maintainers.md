# Maintainer guide

**What this is.** How `@exponentialcms/ember` is built, tested, documented and released. **When to use it.** Before a
pull request or a release.

Quick example, the full local check that CI runs:

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run check:cjs && npm run docs:check && npm run examples && npm pack --dry-run
```

## Architecture

```text
src/
  index.ts     the public API: every export, nothing else
  helpers.ts   expRichText, expImageSrc, expImageAttributes (built on the client and richtext packages)
  store.ts     createExponentialStore, stableKey and the store types
  changes.ts   subscribeToChanges and changesDocument
test/          unit tests (node:test) with hand-driven clients
examples/      runnable examples; _mock/ holds the mock site and Ember stand-ins
scripts/       build, CommonJS check, docs and examples tooling, the live smoke test
docs/          these documents; api-reference.md is generated
```

Design rules:

- **No import of Ember.** Everything is plain functions and objects; the app wraps them. This keeps the package
  independent of Ember versions and builds, and testable on Node.
- **No runtime dependencies.** The client and richtext packages are peers.
- **Never store what may be stale.** The generation counter in the store guarantees an answer from before an
  `invalidate()` is never stored.
- **Live updates never die silently.** Every failure goes to `onError`; the loop survives handler errors.

## Scripts and CI

| Script | Does |
|---|---|
| `npm run build` | ESM and CommonJS builds into `dist/` |
| `npm run check:cjs` | requires the CommonJS build and checks its exports |
| `npm test` | compiles and runs `test/` with `node --test` |
| `npm run docs:api` | regenerates `docs/api-reference.md` from TSDoc |
| `npm run docs:check` | fails on a stale API reference or an export without an `@example` (or with a cut-short one), then type-checks every TypeScript block and parses every JavaScript and JSON block of the README, docs and example READMEs |
| `npm run examples` | compiles and runs every example against the mock |

CI (`.github/workflows/ci.yml`) runs all of them on Node 20, 22 and 24 for every push and pull request.
`live.yml` runs a daily smoke test against a live Exponential 6 site (`scripts/live-smoke.mjs`). Run builds on a
shared host niced and one at a time.

## Documentation rules

- Every export has a TSDoc summary and an `@example` with a ` ```ts ` block. Never write a bare `@word` inside an
  example (a template's `@image`): TSDoc reads it as a new tag and cuts the example; the generator refuses that.
- `docs/api-reference.md` is generated; never edit it by hand.
- Glimmer blocks (`gjs`, `gts`, `hbs`) are counted, not compiled; keep their logic in TypeScript blocks or examples
  where it can be checked.
- Every page opens with **What this is / When to use it** and a quick example.

## Adding things

- **A helper:** a plain function in `src/helpers.ts` whose options are its last parameter (named template arguments
  arrive there); export it from `index.ts`; TSDoc with an example; an example in `examples/`; a row in
  [configuration.md](configuration.md) and a section in [templates-and-helpers.md](templates-and-helpers.md).
- **A store option:** add it to `ExponentialStoreOptions` with its default in the TSDoc; keep the default behavior;
  test it with the manual client of `test/ember.test.ts`; document it in [configuration.md](configuration.md) and
  [store.md](store.md).
- **A datatype or field:** nothing here. The store is schema-agnostic; value types belong to
  `@exponentialcms/datatypes`, generated types to `@exponentialcms/codegen`, rendering of rich text to
  `@exponentialcms/richtext`.
- **A filter of live updates:** add it to `SubscribeToChangesOptions` and to `changesDocument()` as a variable (never
  interpolated), matching an argument of the server's `contentEvents`.

## Regenerating from the schema

There is no generated code here. When the server adds fields to `ContentEvent` that `tagsForEvent()` reads, add them
to `EVENT_FIELDS` in `src/changes.ts`.

## Release checklist

A published version is permanent: it can never be changed, replaced or withdrawn.

1. Check existing versions: `git tag -l 'v*' --sort=version:refname | tail -5` and `npm view @exponentialcms/ember versions`.
2. Decide the version by [upgrading.md](upgrading.md); update `package.json` and `CHANGELOG.md` in one commit.
3. Full check on a clean checkout; CI green on `main`.
4. `npm pack` and inspect: `dist/`, `src/`, `docs/`, README, LICENSE, CHANGELOG; no build output of tests or examples.
5. A maintainer tags `v<version>`, publishes, and creates the GitHub release. Never move or re-create a tag.
