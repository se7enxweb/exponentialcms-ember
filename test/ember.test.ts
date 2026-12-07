import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ClientResult, SubscriptionEvent } from '@exponentialcms/client';
import {
  changesDocument,
  createExponentialStore,
  expImageAttributes,
  expImageSrc,
  expRichText,
  stableKey,
  subscribeToChanges,
  type QueryClient,
  type SubscribeClient,
} from '../src/index.js';

interface Call {
  document: string;
  variables: Record<string, unknown> | undefined;
  resolve: (data: unknown, tags: string[]) => void;
  reject: (error: unknown) => void;
}

function manualClient() {
  const calls: Call[] = [];
  const client = {
    execute: <TData>(document: string, variables?: Record<string, unknown>) =>
      new Promise<ClientResult<TData>>((resolve, reject) => {
        calls.push({ document, variables, resolve: (data, tags) => resolve({ data: data as TData, cacheTags: tags } as ClientResult<TData>), reject });
      }),
  } as QueryClient;
  return { client, calls };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

test('expRichText gives escaped HTML with safe links', () => {
  const html = expRichText('<section><paragraph>a &lt;script&gt; <link href="javascript:alert(1)">x</link> <link node_id="3">y</link></paragraph></section>', {
    resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined),
  });
  assert.doesNotMatch(html, /<script|javascript:/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<a href="\/node\/3">y<\/a>/);
  assert.equal(expRichText({ type: 'document', children: [{ type: 'literal', value: '<b>' }] }), '<pre>&lt;b&gt;</pre>');
  assert.equal(expRichText(undefined), '');
});

test('expRichText takes the links of the GraphQL answer, the same as RichText of the other packages', () => {
  const xml = '<section><paragraph><link node_id="60">team</link> <link url_id="7">bad</link> <link node_id="9" target="_blank">x</link></paragraph></section>';
  const links = [
    { nodeId: 60, href: '/about/team' },
    { urlId: 7, href: 'javascript:alert(1)' },
    { nodeId: 9, href: 'https://example.com/x' },
  ];
  const html = expRichText(xml, { links });
  assert.match(html, /<a href="\/about\/team">team<\/a>/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, / bad /);
  assert.match(html, /<a href="https:\/\/example.com\/x" target="_blank" rel="noopener noreferrer">x<\/a>/);
  assert.match(expRichText(xml, { links, resolveLink: (l) => (l.nodeId === 60 ? '/news' : undefined) }), /<a href="\/news">team<\/a>/);
  assert.match(expRichText('<section><header>T</header></section>', { headingOffset: 99 }), /^<h6>T<\/h6>$/);
  for (const headingOffset of [Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(expRichText('<section><header>T</header></section>', { headingOffset }), '<h1>T</h1>', String(headingOffset));
  }
  assert.equal(expRichText('<section><header>T</header></section>', { headingOffset: 1.7 }), '<h2>T</h2>');
});

test('the image helpers give safe addresses only', () => {
  const image = {
    alt: 'A cat',
    variations: [
      { alias: 'small', url: '/var/small.jpg', width: 480, height: 320 },
      { alias: 'evil', url: 'javascript:alert(1)', width: 1, height: 1 },
    ],
  };
  assert.equal(expImageSrc(image, 'small'), '/var/small.jpg');
  assert.equal(expImageSrc(image, 'evil'), undefined);
  assert.equal(expImageSrc(null, 'small'), undefined);
  assert.deepEqual(expImageAttributes(image, 'small', { srcSetAliases: ['small', 'evil'], sizes: '50vw' }), {
    src: '/var/small.jpg',
    alt: 'A cat',
    width: 480,
    height: 320,
    srcset: '/var/small.jpg 480w',
    sizes: '50vw',
  });
  assert.equal(expImageAttributes(image, 'evil'), null);
});

test('stableKey ignores the order of keys and undefined values', () => {
  assert.equal(stableKey({ b: 1, a: [1, { d: 2, c: undefined }] }), stableKey({ a: [1, { d: 2 }], b: 1 }));
  assert.notEqual(stableKey({ a: 1 }), stableKey({ a: '1' }));
  assert.equal(stableKey(undefined), 'null');
});

test('the store sends one request for loads at once and answers later loads from memory', async () => {
  const { client, calls } = manualClient();
  const store = createExponentialStore(client);
  const a = store.load('q', { id: 1, lang: 'eng' });
  const b = store.load('q', { lang: 'eng', id: 1 });
  const other = store.load('q', { id: 2 });
  assert.equal(calls.length, 2, 'the same document and variables are one request');
  calls[0]?.resolve({ n: 1 }, ['ez-all', 'c1', 'l10']);
  calls[1]?.resolve({ n: 2 }, ['ez-all', 'c2']);
  assert.deepEqual(await a, { n: 1 });
  assert.equal(await b, await a);
  assert.deepEqual(await other, { n: 2 });
  assert.deepEqual(await store.load('q', { id: 1, lang: 'eng' }), { n: 1 });
  assert.equal(calls.length, 2, 'a stored answer needs no request');
  assert.deepEqual(store.peek('q', { id: 2 }), { n: 2 });
  assert.deepEqual(store.tagsOf('q', { id: 1, lang: 'eng' }), ['ez-all', 'c1', 'l10']);
  assert.equal(store.size, 2);
  const forced = store.load('q', { id: 2 }, { force: true });
  assert.equal(calls.length, 3);
  calls[2]?.resolve({ n: 22 }, ['ez-all', 'c2']);
  assert.deepEqual(await forced, { n: 22 });
  assert.deepEqual(store.peek('q', { id: 2 }), { n: 22 });
});

test('invalidate drops the entries of the tags and tells the listeners', async () => {
  const { client, calls } = manualClient();
  const store = createExponentialStore(client);
  const heard: [string[], number][] = [];
  const off = store.onInvalidate((tags, dropped) => heard.push([tags, dropped]));
  const one = store.load('q', { id: 1 });
  const two = store.load('q', { id: 2 });
  calls[0]?.resolve({ n: 1 }, ['ez-all', 'c1']);
  calls[1]?.resolve({ n: 2 }, ['ez-all', 'c2']);
  await Promise.all([one, two]);
  assert.equal(store.invalidate(['c1', 'c1']), 1);
  assert.equal(store.peek('q', { id: 1 }), undefined);
  assert.deepEqual(store.peek('q', { id: 2 }), { n: 2 });
  assert.equal(store.invalidate(['ez-all']), 1);
  assert.equal(store.size, 0);
  assert.deepEqual(heard, [[['c1'], 1], [['ez-all'], 1]]);
  off();
  store.invalidate(['c9']);
  assert.equal(heard.length, 2, 'an unsubscribed listener hears nothing');
});

test('an answer on its way while invalidate() runs is returned but not stored, nor shared', async () => {
  const { client, calls } = manualClient();
  const store = createExponentialStore(client);
  const before = store.load('q', { id: 1 });
  store.invalidate(['c1']);
  const after = store.load('q', { id: 1 });
  assert.equal(calls.length, 2, 'a load after the change does not join the request from before it');
  calls[0]?.resolve({ old: true }, ['ez-all', 'c1']);
  assert.deepEqual(await before, { old: true });
  assert.equal(store.peek('q', { id: 1 }), undefined, 'the answer from before the change is not stored');
  calls[1]?.resolve({ old: false }, ['ez-all', 'c1']);
  assert.deepEqual(await after, { old: false });
  assert.deepEqual(store.peek('q', { id: 1 }), { old: false });
});

test('a forced reload that started later wins over an earlier answer', async () => {
  const { client, calls } = manualClient();
  const store = createExponentialStore(client);
  const first = store.load('q');
  const second = store.load('q', undefined, { force: true });
  calls[1]?.resolve({ v: 2 }, ['ez-all']);
  await second;
  calls[0]?.resolve({ v: 1 }, ['ez-all']);
  await first;
  assert.deepEqual(store.peek('q'), { v: 2 });
});

test('failures are not stored; the next load asks again', async () => {
  const { client, calls } = manualClient();
  const store = createExponentialStore(client);
  const failing = store.load('q');
  calls[0]?.reject(new Error('down'));
  await assert.rejects(failing, /down/);
  const again = store.load('q');
  assert.equal(calls.length, 2);
  calls[1]?.resolve({ ok: true }, ['ez-all']);
  assert.deepEqual(await again, { ok: true });
});

test('entries expire after ttlMs and the least recently used go first', async () => {
  const { client, calls } = manualClient();
  let now = 0;
  const store = createExponentialStore(client, { maxEntries: 2, ttlMs: 1000, now: () => now });
  for (const id of [1, 2]) {
    const p = store.load('q', { id });
    calls[calls.length - 1]?.resolve({ id }, ['ez-all']);
    await p;
  }
  store.peek('q', { id: 1 }); // 1 is used, 2 is now the oldest
  const three = store.load('q', { id: 3 });
  calls[2]?.resolve({ id: 3 }, ['ez-all']);
  await three;
  assert.equal(store.size, 2);
  assert.equal(store.peek('q', { id: 2 }), undefined, 'the least recently used went');
  assert.deepEqual(store.peek('q', { id: 1 }), { id: 1 });
  now = 1500;
  assert.equal(store.peek('q', { id: 1 }), undefined, 'an old entry is not fresh');
  store.clear();
  assert.equal(store.size, 0);
});

test('changesDocument puts filters into variables', () => {
  assert.equal(
    changesDocument().document,
    'subscription ExponentialChanges { contentEvents { id event time objectId nodeIds mainNodeId parentNodeIds oldParentNodeId newParentNodeId } }',
  );
  const filtered = changesDocument({ classes: ['ng_article'], subtreeId: 2 });
  assert.match(filtered.document, /^subscription ExponentialChanges\(\$classes: \[String!\], \$subtreeId: Int\) \{ contentEvents\(classes: \$classes, subtreeId: \$subtreeId\)/);
  assert.deepEqual(filtered.variables, { classes: ['ng_article'], subtreeId: 2 });
});

/** A client whose subscription yields the given events, then waits until aborted (or fails). */
function subscribingClient(events: unknown[], fail?: Error) {
  const seen: { document: string; variables: Record<string, unknown> | undefined; signal: AbortSignal | undefined }[] = [];
  const client = {
    subscribe: async function* <TData>(document: string, variables?: Record<string, unknown>, options?: { signal?: AbortSignal }): AsyncGenerator<SubscriptionEvent<TData>, void, undefined> {
      seen.push({ document, variables, signal: options?.signal });
      for (const data of events) {
        yield { id: undefined, data: data as TData };
      }
      if (fail) throw fail;
      await new Promise<void>((resolve) => options?.signal?.addEventListener('abort', () => resolve(), { once: true }));
    },
  } as SubscribeClient;
  return { client, seen };
}

test('subscribeToChanges invalidates the store by the tags of each event', async () => {
  const dropped: string[][] = [];
  const store = { invalidate: (tags: Iterable<string>) => (dropped.push([...tags]), 0) };
  const { client, seen } = subscribingClient([
    { contentEvents: { id: '1', event: 'publish', time: 't', objectId: 12, nodeIds: [14], parentNodeIds: [2] } },
    { contentEvents: { id: '2', event: 'clear', time: 't' } },
    { contentEvents: { id: '3', event: 'shop.order.paid', time: 't' } },
    { contentEvents: null },
  ]);
  const events: string[] = [];
  const changes = subscribeToChanges(client, store, { classes: ['ng_article'], onEvent: (e) => events.push(e.id) });
  await tick();
  assert.deepEqual(dropped, [['c12', 'l14', 'pl2', 'l2', 'p2', 'dq'], ['ez-all'], ['ez-all']]);
  assert.deepEqual(events, ['1', '2', '3']);
  assert.deepEqual(seen[0]?.variables, { classes: ['ng_article'] });
  changes.stop();
  await changes.done;
  assert.equal(seen[0]?.signal?.aborted, true);
});

test('subscribeToChanges reports a failure and stops with an outer signal', async () => {
  const errors: unknown[] = [];
  const store = { invalidate: () => 0 };
  const failing = subscribeToChanges(subscribingClient([], new Error('forbidden')).client, store, { onError: (e) => errors.push(e) });
  await failing.done;
  assert.match(String(errors[0]), /forbidden/);
  const outer = new AbortController();
  const { client, seen } = subscribingClient([]);
  const running = subscribeToChanges(client, store, { signal: outer.signal, onError: (e) => errors.push(e) });
  await tick();
  outer.abort();
  await running.done;
  assert.equal(seen[0]?.signal?.aborted, true);
  assert.equal(errors.length, 1, 'stopping is not an error');
});

test('stableKey reads toJSON(), so different dates are different keys', () => {
  assert.notEqual(stableKey({ after: new Date(0) }), stableKey({ after: new Date(1000) }));
  assert.equal(stableKey({ after: new Date(0) }), '{"after":"1970-01-01T00:00:00.000Z"}');
  assert.equal(stableKey({ v: { toJSON: () => ({ b: 1, a: 2 }) } }), '{"v":{"a":2,"b":1}}');
});

test('a failing invalidation listener is reported and the others still run', async () => {
  const errors: unknown[] = [];
  const store = createExponentialStore(manualClient().client, { onError: (e) => errors.push(e) });
  const heard: string[] = [];
  store.onInvalidate(() => {
    throw new Error('listener broke');
  });
  store.onInvalidate((tags) => heard.push(...tags));
  assert.doesNotThrow(() => store.invalidate(['c1']));
  assert.deepEqual(heard, ['c1']);
  assert.match(String(errors[0]), /listener broke/);
  const logged = mock.method(console, 'error', () => undefined);
  try {
    const plain = createExponentialStore(manualClient().client);
    plain.onInvalidate(() => {
      throw new Error('again');
    });
    plain.invalidate(['c2']);
    assert.equal(logged.mock.callCount(), 1, 'the default reports to console.error');
  } finally {
    logged.mock.restore();
  }
});

test('ez-all clears the whole store, also entries without that tag, and tells the listeners', async () => {
  const { client, calls } = manualClient();
  const store = createExponentialStore(client);
  const heard: [string[], number][] = [];
  store.onInvalidate((tags, dropped) => heard.push([tags, dropped]));
  const a = store.load('q', { id: 1 });
  const b = store.load('q', { id: 2 });
  calls[0]?.resolve({ n: 1 }, ['c1']);
  calls[1]?.resolve({ n: 2 }, ['ez-all', 'c2']);
  await Promise.all([a, b]);
  assert.equal(store.invalidate(['ez-all']), 2);
  assert.equal(store.size, 0);
  assert.deepEqual(heard, [[['ez-all'], 2]]);
});

test('a clear event empties the store; a failing onEvent or store is reported and the loop goes on', async () => {
  const { client: queries, calls } = manualClient();
  const store = createExponentialStore(queries);
  const loaded = store.load('q');
  calls[0]?.resolve({ n: 1 }, ['c1']);
  await loaded;
  const errors: unknown[] = [];
  const { client } = subscribingClient([
    { contentEvents: { id: '1', event: 'publish', time: 't', objectId: 5 } },
    { contentEvents: { id: '2', event: 'clear', time: 't', objectId: 9 } },
    { contentEvents: { id: '3', event: 'publish', time: 't', objectId: 6 } },
  ]);
  const seen: string[] = [];
  const changes = subscribeToChanges(client, store, {
    onEvent: (e) => {
      seen.push(e.id);
      if (e.id === '1') throw new Error('handler broke');
    },
    onError: (e) => errors.push(e),
  });
  await tick();
  assert.deepEqual(seen, ['1', '2', '3'], 'the loop went on after the failing handler');
  assert.equal(store.size, 0, 'the clear event emptied the store, though the entry had no ez-all tag');
  assert.match(String(errors[0]), /handler broke/);
  const brokenStore = { invalidate: () => { throw new Error('store broke'); } };
  const again = subscribeToChanges(subscribingClient([{ contentEvents: { id: '4', event: 'publish', time: 't', objectId: 1 } }, { contentEvents: { id: '5', event: 'publish', time: 't', objectId: 2 } }]).client, brokenStore, {
    onEvent: (e) => seen.push(e.id),
    onError: (e) => errors.push(e),
  });
  await tick();
  assert.deepEqual(seen.slice(3), ['4', '5']);
  assert.equal(errors.filter((e) => /store broke/.test(String(e))).length, 2);
  changes.stop();
  again.stop();
  await Promise.all([changes.done, again.done]);
});

test('a load with a signal passes it to the request, is never shared, and an aborted answer is not stored', async () => {
  const seen: (AbortSignal | undefined)[] = [];
  const pending: ((data: unknown) => void)[] = [];
  const client = {
    execute: <TData>(_document: string, _variables?: Record<string, unknown>, options?: { signal?: AbortSignal }) =>
      new Promise<ClientResult<TData>>((resolve, reject) => {
        seen.push(options?.signal);
        options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true });
        pending.push((data) => resolve({ data: data as TData, cacheTags: ['c1'] } as ClientResult<TData>));
      }),
  } as QueryClient;
  const store = createExponentialStore(client);

  // the signal reaches the request, and cancelling rejects the load and stores nothing
  const controller = new AbortController();
  const cancelled = store.load('q', { id: 1 }, { signal: controller.signal });
  assert.equal(seen[0], controller.signal);
  controller.abort(new Error('left the route'));
  await assert.rejects(cancelled, /left the route/);
  assert.equal(store.peek('q', { id: 1 }), undefined);

  // a load without a signal does not join a cancellable one, and the other way round
  const plain = store.load('q', { id: 2 });
  const second = new AbortController();
  const own = store.load('q', { id: 2 }, { signal: second.signal });
  assert.equal(seen.length, 3, 'a signalled load gets a request of its own');
  second.abort(new Error('gone'));
  await assert.rejects(own, /gone/);
  pending[1]?.({ n: 2 });
  assert.deepEqual(await plain, { n: 2 }, 'cancelling one load never cancels another');

  // a signalled load that completes is stored, and a stored answer is returned at once
  const third = new AbortController();
  const ok = store.load('q', { id: 3 }, { signal: third.signal });
  pending[3]?.({ n: 3 });
  assert.deepEqual(await ok, { n: 3 });
  assert.deepEqual(store.peek('q', { id: 3 }), { n: 3 });
  assert.deepEqual(await store.load('q', { id: 3 }, { signal: new AbortController().signal }), { n: 3 });
  assert.equal(seen.length, 4, 'a stored answer needs no request');
});
