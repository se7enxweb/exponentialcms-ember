# 07: Images

**Shows:** `expImageSrc(image, alias)` and `expImageAttributes(image, alias, options)`.

```bash
npm run build && npm run examples -- 07
```

Both are built on the client's `imageAttributes()`: only `http(s):` addresses and site paths pass, an alias that was
not asked for gives nothing, `width`/`height` are set only when the server sent them, and `alt` falls back to the
`alt` option. In a template:

```hbs
{{#let (expImageAttributes @image "i1200" srcSetAliases=(array "i480" "i1200") sizes="100vw") as |img|}}
  {{#if img}}<img src={{img.src}} alt={{img.alt}} width={{img.width}} height={{img.height}} srcset={{img.srcset}} sizes={{img.sizes}}>{{/if}}
{{/let}}
```
