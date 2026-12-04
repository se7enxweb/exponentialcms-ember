# Troubleshooting

**What this is.** Symptoms, causes, fixes. **When to use it.** Something does not work.

Quick example, the first check: does an answer carry cache tags in the browser?

```ts
const tags = store.tagsOf('query ($id: Int) { node(id: $id) { name } }', { id: 868 });
console.log(tags); // [] or undefined: CORS does not expose X-Exponential-Cache-Tags, or the entry is not stored
```

| Symptom | Cause | Fix |
|---|---|---|
| a page never updates after a publish | no live updates, no `ttlMs`, or tags are empty (CORS) | `subscribeToChanges()`, a `ttlMs`, `ExposedHeaders[]=X-Exponential-Cache-Tags` |
| entries are dropped but the page stays | nothing refreshes the route | `store.onInvalidate(() => this.router.refresh())` |
| `FORBIDDEN` in `onError` after `subscribeToChanges()` | anonymous subscriptions are off | sign the visitor in, or ask the site to allow anonymous subscriptions |
| `SUBSCRIPTION_LIMIT` | one subscription per component or tab | one per app instance |
| the same data is requested twice | the document text differs (whitespace, a variable interpolated) | one constant per query; values as variables |
| one visitor sees another's data (FastBoot) | a module-level store | a store per request (service field) |
| a user sees the previous user's data | the store kept answers across sign-in | `store.clear()` on sign-in and sign-out |
| rich text shows as escaped HTML | the string was not marked safe | `htmlSafe(expRichText(...))` |
| `XmlParseError` | the field holds malformed XML | catch it; see [errors-and-retries.md](errors-and-retries.md#malformed-rich-text) |
| an image does not show | the alias was not in `variations(aliases:)`, or the URL is not safe | ask for the alias; check the URL |
| a helper does nothing in `.hbs` on Ember < 4.5 | plain functions are not helpers there | wrap with `helper()` |
| edits in one route show up in another | stored data was mutated | treat it as read-only; `structuredClone()` before editing |
