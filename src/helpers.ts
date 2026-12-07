/**
 * Template helpers as plain functions: Ember 4.5 and later call a function as a helper, with the named arguments as
 * the last argument. No Ember import.
 */

import { imageAttributes, type ImageAttributes, type ImageValueLike } from '@exponentialcms/client';
import { parseRichText, toHtml, type RenderOptions, type RichTextDocument } from '@exponentialcms/richtext';

/**
 * The HTML of a rich text (`ezxmltext`) field: every text and attribute escaped, links with a safe scheme only.
 * Ember escapes a plain string in a template, so mark the result safe with `htmlSafe()` where you use it. HTML that
 * your own `renderEmbed` or `renderCustom` returns is inserted as it is: escape what you put in it.
 *
 * @param xmlOrDocument - The stored XML (`body { xml }`), a document parsed by `parseRichText()`, or null/undefined (gives `''`).
 * @param options - The render options of `@exponentialcms/richtext`'s `toHtml()` (`links`, `resolveLink`, `headingOffset`,
 *   `renderEmbed` ...). A `headingOffset` that is not a finite number counts as 0; headings stay within h1 to h6.
 * @returns The HTML string.
 *
 * @example
 * ```ts
 * import { expRichText } from '@exponentialcms/ember';
 *
 * // app/components/article-body.js: get body() { return htmlSafe(expRichText(this.args.xml, options)); }
 * const html = expRichText('<section><paragraph>See <link node_id="868">this</link>.</paragraph></section>', {
 *   resolveLink: (link) => (link.nodeId ? `/node/${link.nodeId}` : undefined),
 * });
 * // '<p>See <a href="/node/868">this</a>.</p>'
 * ```
 */
export function expRichText(xmlOrDocument: string | RichTextDocument | null | undefined, options: RenderOptions = {}): string {
  const document = typeof xmlOrDocument === 'object' && xmlOrDocument !== null ? xmlOrDocument : parseRichText(xmlOrDocument);
  // a template passes what it has: NaN, Infinity or 1.5 would make an <hNaN> tag; whole numbers only, else none
  const offset = options.headingOffset;
  const headingOffset = typeof offset === 'number' && Number.isFinite(offset) ? Math.trunc(offset) : 0;
  return toHtml(document, { ...options, headingOffset });
}

/**
 * The address of an image alias, or `undefined` when the alias was not asked for or its address is not safe
 * (`javascript:`, `data:`, another host by `//`). A plain function: Ember 4.5 and later call it as a template helper.
 *
 * @param image - The Image value of the query (`image { alt variations(aliases: [...]) { alias url width height } }`).
 * @param alias - The image alias.
 *
 * @example
 * ```ts
 * import { expImageSrc } from '@exponentialcms/ember';
 *
 * // in a template: <img src={{expImageSrc this.image "i480"}} alt="">
 * const src = expImageSrc({ variations: [{ alias: 'i480', url: '/images/a-480.jpg', width: 480, height: 320 }] }, 'i480');
 * // '/images/a-480.jpg'
 * ```
 */
export function expImageSrc(image: ImageValueLike | null | undefined, alias: string): string | undefined {
  return imageAttributes(image, alias)?.src;
}

/**
 * The attributes of an `<img>` of an image alias (`src`, `alt`, `width`, `height`, `srcset`, `sizes`), or `null`
 * when the alias was not asked for or is not safe. Template helper named arguments (`srcSetAliases=`, `sizes=`, `alt=`)
 * arrive as the options.
 *
 * @param image - The Image value.
 * @param alias - The alias for `src`.
 * @param options - `srcSetAliases`, `sizes` (used only with a srcset), `alt` (fallback when the image has none).
 *
 * @example
 * ```ts
 * import { expImageAttributes } from '@exponentialcms/ember';
 *
 * const image = { alt: 'A cat', variations: [
 *   { alias: 'i480', url: '/a-480.jpg', width: 480, height: 320 },
 *   { alias: 'i1200', url: '/a-1200.jpg', width: 1200, height: 800 },
 * ] };
 * const img = expImageAttributes(image, 'i1200', { srcSetAliases: ['i480', 'i1200'], sizes: '100vw' });
 * // { src: '/a-1200.jpg', alt: 'A cat', width: 1200, height: 800, srcset: '/a-480.jpg 480w, /a-1200.jpg 1200w', sizes: '100vw' }
 * ```
 */
export function expImageAttributes(
  image: ImageValueLike | null | undefined,
  alias: string,
  options: { srcSetAliases?: string[]; sizes?: string; alt?: string } = {},
): ImageAttributes | null {
  return imageAttributes(image, alias, options);
}
