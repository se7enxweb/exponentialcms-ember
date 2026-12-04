# Installation

**What this is.** How to add `@exponentialcms/ember` to an Ember app with each package manager, and what each Ember
build needs. **When to use it.** Setting up.

Quick example:

```bash
npm install @exponentialcms/client @exponentialcms/richtext @exponentialcms/ember
```

## Package managers

| Tool | Command |
|---|---|
| npm | `npm install @exponentialcms/client @exponentialcms/richtext @exponentialcms/ember` |
| pnpm | `pnpm add @exponentialcms/client @exponentialcms/richtext @exponentialcms/ember` |
| Yarn | `yarn add @exponentialcms/client @exponentialcms/richtext @exponentialcms/ember` |
| Bun | `bun add @exponentialcms/client @exponentialcms/richtext @exponentialcms/ember` |
| Deno | `npm:@exponentialcms/ember` (for tests or tools; Ember apps build with Node) |

The package has no runtime dependencies of its own. `@exponentialcms/client` and `@exponentialcms/richtext` are peer
dependencies, so your app decides their versions.

### Before the first npm release

Install from GitHub; each package builds itself on install (`prepare`):

```bash
npm install github:se7enxweb/exponentialcms-client github:se7enxweb/exponentialcms-richtext github:se7enxweb/exponentialcms-ember
```

Pin commits (`#<commit>`) for reproducible builds.

## Compatibility

| | Supported | Tested in CI |
|---|---|---|
| Node.js (build, tests, FastBoot) | 20, 22, 24 | yes |
| Ember | 4.5 and later (plain-function helpers), 5.x, 6.x | no: the package imports nothing of Ember, CI runs it with stand-ins |
| Builds | classic (ember-auto-import), Embroider, Vite | no |
| FastBoot | current | no |
| TypeScript | 5.x | yes |
| Module formats | ESM and CommonJS, both typed | yes (`check:cjs`) |
| Exponential | 6.0 and later, GraphQL API on | via the client's contract tests |

Ember older than 4.5 cannot call plain functions as helpers: wrap each in `helper()` from `@ember/component/helper`
(see [templates-and-helpers.md](templates-and-helpers.md#ember-before-45)).

## Builds

- **Classic build:** `ember-auto-import` (default since Ember 3.x) imports npm packages; nothing to configure.
- **Embroider and Vite:** ESM imports work as is.
- **TypeScript apps:** the package ships `.d.ts` files; no `@types` package is needed.

## Checking the installation

```bash
node --input-type=module -e "import('@exponentialcms/ember').then(m => console.log(Object.keys(m)))"
```
