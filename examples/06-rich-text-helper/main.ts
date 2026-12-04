// expRichText(): escaped HTML of a rich text field, links resolved, unsafe schemes dropped.
import assert from 'node:assert/strict';
import { expRichText } from '@exponentialcms/ember';
import { show } from '../_mock/site.js';

const xml =
  '<section><heading>Ten minutes</heading><paragraph>Read <link node_id="868">the article</link>, ' +
  'not <link href="javascript:alert(1)">this</link>. &lt;script&gt; stays text.</paragraph></section>';

const html = expRichText(xml, { resolveLink: (link) => (link.nodeId ? `/node/${link.nodeId}` : undefined) });
show(html);
assert.match(html, /<a href="\/node\/868">the article<\/a>/);
assert.doesNotMatch(html, /javascript:/);
assert.match(html, /&lt;script&gt;/);

// a parsed document works too, and an empty field gives ''
assert.equal(expRichText({ type: 'document', children: [{ type: 'literal', value: '<b>' }] }), '<pre>&lt;b&gt;</pre>');
assert.equal(expRichText(null), '');
assert.equal(expRichText(undefined), '');
