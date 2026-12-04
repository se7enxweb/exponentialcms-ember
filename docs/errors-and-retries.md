# Errors and retries

**What this is.** What can fail in `@exponentialcms/ember`, what each function does with a failure, and how errors
reach Ember's error substates. **When to use it.** Writing error templates, or reading an error in the console.

Quick example:

```ts
import { ExponentialError } from '@exponentialcms/client';

try {
  await store.load('query ($id: Int) { node(id: $id) { name } }', { id: 868 });
} catch (error) {
  if (error instanceof ExponentialError) console.error(error.kind, error.status, error.requestId);
}
```

## Where errors come from

| Function | Failure | Result |
|---|---|---|
| `store.load()` | any error of `client.execute()` | the promise rejects with it; nothing is stored; the next `load()` asks again |
| `store.load()` while another identical load fails | the shared request fails | every caller gets the same rejection |
| `store.invalidate()` | a listener throws | reported to `onError` (default `console.error`); other listeners run; `invalidate()` returns normally |
| `subscribeToChanges()` | `onEvent` or the store throws | reported to `onError`; the subscription goes on |
| `subscribeToChanges()` | the subscription fails for good | reported to `onError` once; `done` resolves |
| `expRichText()` | malformed XML | the error of `@exponentialcms/richtext`'s parser is thrown (for example `XmlParseError`) |
| `expImageSrc()`, `expImageAttributes()` | missing alias, unsafe URL | `undefined` / `null`, never an error |

The errors of the client are `ExponentialError` subclasses with `kind` (`graphql`, `http`, `rate-limited`,
`shield-challenge`, `network`, `timeout`, `aborted`, `invalid-response`), `status` and `requestId`; GraphQL errors
also carry the server's `codes` (`FORBIDDEN`, `NOT_FOUND`, `BAD_USER_INPUT` ...).

## Ember error substates

A rejected `model()` promise sends Ember to the route's `error` substate with the error as its model:

```gjs
// app/templates/article-error.gjs
<template>
  <h1>This page could not be loaded</h1>
  <p>Reference: {{@model.requestId}}</p>
</template>
```

A missing node is **not** an error: `node` is `null` in the data. Check it in the route and redirect or show a
not-found template.

## Retries

The store does not retry. The client does: queries are retried on network errors, timeouts, 502/503/504 and short rate
limits (3 attempts by default; `retry` option of `createClient`). A forced reload (`{ force: true }`) is the user's
retry.

## Malformed rich text

Content saved through the administration is well-formed. If a field can hold anything else, catch it:

```ts
import { expRichText } from '@exponentialcms/ember';

function safeBody(xml: string | null): string {
  try {
    return expRichText(xml);
  } catch {
    return '';
  }
}
```
