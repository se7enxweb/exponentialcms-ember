/**
 * Template helpers as plain functions: Ember 4.5 and later call a function as a helper, with the named arguments as
 * the last argument. No Ember import.
 */

import { imageAttributes, type ImageAttributes, type ImageValueLike } from '@exponentialcms/client';
import { parseRichText, toHtml, type RenderOptions, type RichTextDocument } from '@exponentialcms/richtext';

/**
 * The HTML of a rich text: every text and attribute escaped, links with a safe scheme only. Ember escapes a plain
 * string, so mark it as safe with htmlSafe() where you use it:
 *
 *   // app/components/article-body.js
 *   import { htmlSafe } from '@ember/template';
 *   get body() { return htmlSafe(expRichText(this.args.xml, { resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined) })); }
 *
 * HTML returned by your own renderEmbed or renderCustom is inserted as it is: escape what you put in it.
 */
export function expRichText(xmlOrDocument: string | RichTextDocument | null | undefined, options: RenderOptions = {}): string {
  const document = typeof xmlOrDocument === 'object' && xmlOrDocument !== null ? xmlOrDocument : parseRichText(xmlOrDocument);
  return toHtml(document, options);
}

/**
 * The address of an image alias, or undefined when it was not asked for or is not safe (javascript:, data:).
 *
 *   <img src={{expImageSrc @image "i480"}} alt="">
 */
export function expImageSrc(image: ImageValueLike | null | undefined, alias: string): string | undefined {
  return imageAttributes(image, alias)?.src;
}

/**
 * The attributes of an <img> of an image alias (src, alt, width, height, srcset, sizes), or null.
 *
 *   {{#let (expImageAttributes @image "i1200" srcSetAliases=(array "i480" "i1200") sizes="100vw") as |img|}}
 *     {{#if img}}<img src={{img.src}} alt={{img.alt}} width={{img.width}} height={{img.height}} srcset={{img.srcset}} sizes={{img.sizes}}>{{/if}}
 *   {{/let}}
 */
export function expImageAttributes(
  image: ImageValueLike | null | undefined,
  alias: string,
  options: { srcSetAliases?: string[]; sizes?: string; alt?: string } = {},
): ImageAttributes | null {
  return imageAttributes(image, alias, options);
}
