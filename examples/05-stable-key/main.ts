// stableKey(): the store's key of the variables. Key order does not matter, Dates count as what they send.
import assert from 'node:assert/strict';
import { stableKey } from '@exponentialcms/ember';
import { show } from '../_mock/site.js';

assert.equal(stableKey({ b: 1, a: 2 }), stableKey({ a: 2, b: 1 }));
assert.equal(stableKey({ b: 1, a: new Date(0) }), '{"a":"1970-01-01T00:00:00.000Z","b":1}');
assert.notEqual(stableKey({ day: new Date(0) }), stableKey({ day: new Date(86_400_000) }));
// undefined properties are left out, as JSON leaves them out of the request
assert.equal(stableKey({ a: 1, b: undefined }), stableKey({ a: 1 }));
// in arrays undefined becomes null, as JSON sends it
assert.equal(stableKey([1, undefined]), '[1,null]');
assert.equal(stableKey(undefined), 'null');
show(stableKey({ parent: 2, classes: ['ng_article'], first: 10 }));
