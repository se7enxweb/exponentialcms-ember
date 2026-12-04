import { test } from 'node:test';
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
  assert.deepEqual(dropped, [['c12', 'l14', 'pl2', 'l2'], ['ez-all'], ['ez-all']]);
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
