# 06: Rich text

**Shows:** `expRichText(xmlOrDocument, options)` with `resolveLink`, a parsed document, and empty fields.

```bash
npm run build && npm run examples -- 06
```

The result is an HTML string in which every text and attribute is escaped and only links with a safe scheme remain.
Ember escapes plain strings in templates, so wrap it with `htmlSafe()` in a component getter. The options are those of
`@exponentialcms/richtext`'s `toHtml()`; see [docs/templates-and-helpers.md](../../docs/templates-and-helpers.md).
