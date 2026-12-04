# Security

**What this is.** The security model of `@exponentialcms/ember`, what it does for you, and what your app must do.
**When to use it.** Before production, and in reviews of code that renders content or handles sign-in.

Quick example, the two rules that matter most:

```ts
import { createClient } from '@exponentialcms/client';
import { expRichText } from '@exponentialcms/ember';

// 1. no API key in an Ember app: anonymous, or the visitor's own token
const browser = createClient({ url: 'https://www.example.com' });
// 2. only expRichText() output goes through htmlSafe(), never raw field values
const html = expRichText('<section><paragraph>Hello</paragraph></section>');
```

## What the package does

| Risk | Protection |
|---|---|
| script injection through rich text | `expRichText()` escapes all text and attributes; links keep only `http(s):`, `mailto:`, `tel:` and relative addresses |
| `javascript:` or `data:` images | `expImageSrc()` and `expImageAttributes()` give nothing for them |
| answers from before a change shown after it | an answer whose request was on its way during `invalidate()` is never stored |
| a broken listener stopping invalidation | listener errors are reported and the others run |
| a broken event handler ending live updates | errors of `onEvent` and the store are reported; the subscription goes on |

## What your app must do

- **No API keys in the app.** The build is public. Anonymous, a visitor's OAuth token, or a public read key only.
- **`htmlSafe()` only on `expRichText()` output**, never on a field value directly. HTML that your own `renderEmbed` or
  `renderCustom` returns is inserted as is: escape what you put in it.
- **Treat stored data as read-only.** `load()` and `peek()` return the stored object itself. Mutating it changes what
  every later reader sees; copy with `structuredClone()` first.
- **Clear the store when the user changes** (sign-in, sign-out): it holds answers made for one user's rights.
- **FastBoot: a store per request** (a service field does this); never a module-level store on the server.
- **Values as variables.** Build documents from constants; pass user input as variables, never into the text.

## Reporting a vulnerability

Privately to the maintainers (the repository's security policy, or info@se7enx.com), not in a public issue.
