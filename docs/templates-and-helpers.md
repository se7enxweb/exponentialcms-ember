# Templates and helpers (deep dive)

**What this is.** How to use `expRichText()`, `expImageSrc()` and `expImageAttributes()` in template-tag components
(`.gjs`, `.gts`), classic `.hbs` templates, and older Ember. **When to use it.** Rendering Exponential fields.

Quick example:

```gts
import { expImageSrc } from '@exponentialcms/ember';

<template><img src={{expImageSrc @image "i480"}} alt=""></template>
```

## Plain functions as helpers

Ember 4.5 and later call a plain function as a helper: positional arguments are passed in order, named arguments as
one object at the end. The three helpers take their options as that last argument, so
`{{expImageAttributes @image "i1200" sizes="100vw"}}` calls `expImageAttributes(image, 'i1200', { sizes: '100vw' })`.

## Rich text

`expRichText()` returns a string. Ember escapes strings in templates, so mark it safe in a getter:

```gjs
import Component from '@glimmer/component';
import { htmlSafe } from '@ember/template';
import { expRichText } from '@exponentialcms/ember';

export default class Body extends Component {
  get html() {
    return htmlSafe(expRichText(this.args.xml, { headingOffset: 1, resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined) }));
  }
  <template>{{this.html}}</template>
}
```

Why it is safe: every text and attribute is escaped and only `http(s):`, `mailto:`, `tel:` and relative links remain
(the rules of `@exponentialcms/richtext`). The exception is HTML that your own `renderEmbed` or `renderCustom`
returns: it is inserted as is, so escape what you put in it.

Ask for the stored XML in the query: `body { xml }`. Without a value (`null`, `undefined`), the result is `''`.

## Images

```gts
import { expImageAttributes } from '@exponentialcms/ember';

<template>
  {{#let (expImageAttributes @image "i1200" srcSetAliases=(array "i480" "i1200") sizes="100vw" alt="Photo") as |img|}}
    {{#if img}}
      <img src={{img.src}} alt={{img.alt}} width={{img.width}} height={{img.height}} srcset={{img.srcset}} sizes={{img.sizes}}>
    {{/if}}
  {{/let}}
</template>
```

Ask for the aliases you use: `image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }`. The
result is `null` (render nothing or a placeholder) when the alias was not asked for or its address is not safe. Ember
leaves out an attribute whose value is `undefined`, so a missing `srcset` or `width` is simply absent.

## Classic `.hbs` templates

Re-export a helper as an app helper, one file each:

```js
// app/helpers/exp-image-src.js
export { expImageSrc as default } from '@exponentialcms/ember';
```

```hbs
<img src={{exp-image-src @image "i480"}} alt="">
```

For rich text keep the `htmlSafe()` getter in a component class.

## Ember before 4.5

Wrap each function with `helper()`, which passes positional and named arguments separately:

```js
// app/helpers/exp-image-attributes.js
import { helper } from '@ember/component/helper';
import { expImageAttributes } from '@exponentialcms/ember';

export default helper(([image, alias], named) => expImageAttributes(image, alias, named));
```
