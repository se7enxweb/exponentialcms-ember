/**
 * A store for the model() hooks of routes: answers cached by document and variables, one request for callers that ask
 * for the same thing at once, and entries dropped by the cache tags of the answers when content changes.
 */

import type { ExponentialClient, RequestOptions, TypedDocument } from '@exponentialcms/client';

/**
 * What the store uses of a client: `execute()`, which returns the data with its cache tags. An
 * `ExponentialClient` fits; so does any test double with that method.
 *
 * @example
 * ```ts
 * import { createExponentialStore, type QueryClient } from '@exponentialcms/ember';
 *
 * const fake: QueryClient = { execute: async () => ({ data: { name: 'Test' }, cacheTags: ['c1'] }) as never };
 * const store = createExponentialStore(fake);
 * ```
 */
export type QueryClient = Pick<ExponentialClient, 'execute'>;

/**
 * The options of {@link createExponentialStore}.
 *
 * @example
 * ```ts
 * import { createExponentialStore, type ExponentialStoreOptions } from '@exponentialcms/ember';
 *
 * const options: ExponentialStoreOptions = {
 *   maxEntries: 300,                                  // least recently used go first (default 500)
 *   ttlMs: 5 * 60_000,                                // stale after five minutes (default 0: until a tag drops it)
 *   requestOptions: { headers: { 'X-Front-End': 'ember' } },
 *   onError: (error) => console.warn('an invalidation listener failed', error),
 * };
 * const store = createExponentialStore(client, options);
 * ```
 */
export interface ExponentialStoreOptions {
  /** Entries kept at most; the least recently used go first (default 500). */
  maxEntries?: number;
  /** Milliseconds an entry is fresh (default 0: until a tag drops it). */
  ttlMs?: number;
  /** Options of each request (headers ...). */
  requestOptions?: Omit<RequestOptions, 'signal'>;
  /** Now in milliseconds (tests). */
  now?: () => number;
  /** Called with the error of an onInvalidate() listener that threw (default console.error); the others still run. */
  onError?: (error: unknown) => void;
}

/**
 * Options of one {@link ExponentialStore.load}: `force` asks the server even when the store has the answer, and
 * `signal` cancels the request (a route the visitor left).
 *
 * @example
 * ```ts
 * // a "reload" button of a route
 * const fresh = await store.load('query Menu { siteaccess { name } }', undefined, { force: true });
 *
 * // cancel the request when the visitor leaves the route
 * const controller = new AbortController();
 * const pending = store.load('query Menu { siteaccess { name } }', undefined, { signal: controller.signal });
 * controller.abort(); // pending rejects with ExponentialAbortError; nothing is stored
 * await pending.catch(() => undefined);
 * ```
 */
export interface LoadOptions {
  /** Ask the server even when the store has the answer. */
  force?: boolean;
  /**
   * Cancels the request: it rejects with the client's `ExponentialAbortError` and its answer is not stored. A load
   * with a signal gets a request of its own (it never shares one with other loads of the same key, so cancelling it
   * never cancels theirs); an answer already stored is still returned at once.
   */
  signal?: AbortSignal;
}

/**
 * A store of answers for one client, as {@link createExponentialStore} returns it: `load`, `peek`, `tagsOf`,
 * `invalidate`, `clear`, `onInvalidate` and `size`. Stored data is returned by reference: treat it as read-only.
 *
 * @example
 * ```ts
 * import type { ExponentialStore } from '@exponentialcms/ember';
 *
 * function refreshOnChange(s: ExponentialStore, refresh: () => void): () => void {
 *   return s.onInvalidate((tags, dropped) => {
 *     if (dropped > 0) refresh();
 *   });
 * }
 * ```
 */
export interface ExponentialStore {
  /** The data of a query: from the store, from a request on its way, or from a new request. */
  load<TData = unknown, TVariables extends Record<string, unknown> = Record<string, unknown>>(
    document: TypedDocument<TData, TVariables> | string,
    variables?: TVariables,
    options?: LoadOptions,
  ): Promise<TData>;
  /** The stored data of a query, or undefined (no request). */
  peek<TData = unknown>(document: TypedDocument<TData> | string, variables?: Record<string, unknown>): TData | undefined;
  /** The cache tags of a stored answer, or undefined. */
  tagsOf(document: string, variables?: Record<string, unknown>): string[] | undefined;
  /** Drops the entries whose answers carry one of the tags; returns how many were dropped. */
  invalidate(tags: Iterable<string>): number;
  /** Drops everything. */
  clear(): void;
  /** Calls the listener after each invalidate() (to refresh the current route); returns the unsubscribe function. */
  onInvalidate(listener: (tags: string[], dropped: number) => void): () => void;
  /** The number of stored entries. */
  readonly size: number;
}

/**
 * JSON with the keys of objects in order: the same variables in another key order are the same store entry. A value
 * with `toJSON()` (a `Date`) counts as what it sends, `undefined` properties are left out, and `undefined` in arrays is
 * `null`, so two variable objects share a key exactly when they send the same request.
 *
 * @param value - Any JSON-like value.
 *
 * @example
 * ```ts
 * import { stableKey } from '@exponentialcms/ember';
 *
 * stableKey({ b: 1, a: new Date(0) }); // '{"a":"1970-01-01T00:00:00.000Z","b":1}'
 * stableKey({ a: 1, b: undefined }) === stableKey({ a: 1 }); // true
 * ```
 */
export function stableKey(value: unknown): string {
  if (typeof value === 'object' && value !== null && typeof (value as { toJSON?: unknown }).toJSON === 'function') {
    return stableKey((value as { toJSON(): unknown }).toJSON());
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableKey(v === undefined ? null : v)).join(',')}]`;
  }
  if (typeof value === 'object' && value !== null) {
    const entries = Object.keys(value)
      .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableKey((value as Record<string, unknown>)[k])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

interface Entry {
  data: unknown;
  tags: Set<string>;
  storedAt: number;
}

/**
 * A store for the `model()` hooks of routes: answers cached by document and variables (in any key order), one request
 * for loads of the same key at once, entries dropped by the cache tags of their answers (`invalidate`), a size bound
 * and an optional time to live. An answer whose request was on its way while `invalidate()` ran is returned but not
 * stored. Errors are never stored.
 *
 * @param client - An `ExponentialClient`, or anything with `execute()`.
 * @param options - See {@link ExponentialStoreOptions}.
 *
 * @example
 * ```ts
 * import { createClient } from '@exponentialcms/client';
 * import { createExponentialStore } from '@exponentialcms/ember';
 *
 * // app/services/exponential.js: store = createExponentialStore(createClient({ url: config.exponentialUrl }));
 * const exponential = createExponentialStore(createClient({ url: 'https://www.example.com', siteaccess: 'site' }));
 *
 * // app/routes/article.js: model(params) { return this.exponential.store.load(ARTICLE, { id: Number(params.id) }); }
 * const ARTICLE = 'query ($id: Int) { node(id: $id) { name } }';
 * const model = await exponential.load<{ node: { name: string } | null }>(ARTICLE, { id: 868 });
 * ```
 */
export function createExponentialStore(client: QueryClient, options: ExponentialStoreOptions = {}): ExponentialStore {
  const maxEntries = Math.max(1, Math.floor(options.maxEntries ?? 500));
  const ttl = Math.max(0, options.ttlMs ?? 0);
  const now = options.now ?? Date.now;
  const reportError = options.onError ?? ((error: unknown) => console.error('@exponentialcms/ember: an invalidation listener failed', error));
  const entries = new Map<string, Entry>();
  const inflight = new Map<string, Promise<unknown>>();
  const listeners = new Set<(tags: string[], dropped: number) => void>();
  let generation = 0;

  const keyOf = (document: string, variables: Record<string, unknown> | undefined) => `${document}\u0000${stableKey(variables ?? null)}`;
  const fresh = (entry: Entry) => ttl === 0 || now() - entry.storedAt < ttl;
  const hit = (key: string): Entry | undefined => {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (!fresh(entry)) {
      entries.delete(key);
      return undefined;
    }
    // most recently used last
    entries.delete(key);
    entries.set(key, entry);
    return entry;
  };

  return {
    load<TData, TVariables extends Record<string, unknown>>(document: TypedDocument<TData, TVariables> | string, variables?: TVariables, loadOptions: LoadOptions = {}) {
      const key = keyOf(document, variables);
      const signal = loadOptions.signal;
      if (!loadOptions.force) {
        const entry = hit(key);
        if (entry) return Promise.resolve(entry.data as TData);
        const pending = inflight.get(key);
        if (pending && !signal) return pending as Promise<TData>;
      }
      const started = generation;
      if (signal) {
        // a cancellable request of its own: never shared, stored only when it was not cancelled
        return client.execute<TData, TVariables>(document, variables, { ...options.requestOptions, signal }).then((result) => {
          if (!signal.aborted && started === generation && !inflight.has(key)) {
            entries.delete(key);
            entries.set(key, { data: result.data, tags: new Set(result.cacheTags), storedAt: now() });
            while (entries.size > maxEntries) {
              const oldest = entries.keys().next().value;
              if (oldest === undefined) break;
              entries.delete(oldest);
            }
          }
          return result.data;
        });
      }
      const request = client.execute<TData, TVariables>(document, variables, { ...options.requestOptions }).then(
        (result) => {
          // only the latest request of a key is stored: a forced reload that started later wins
          const latest = inflight.get(key) === request;
          if (latest) inflight.delete(key);
          if (latest && started === generation) {
            entries.delete(key);
            entries.set(key, { data: result.data, tags: new Set(result.cacheTags), storedAt: now() });
            while (entries.size > maxEntries) {
              const oldest = entries.keys().next().value;
              if (oldest === undefined) break;
              entries.delete(oldest);
            }
          }
          return result.data;
        },
        (error: unknown) => {
          if (inflight.get(key) === request) inflight.delete(key);
          throw error;
        },
      );
      inflight.set(key, request);
      return request;
    },
    peek<TData>(document: string, variables?: Record<string, unknown>) {
      return hit(keyOf(document, variables))?.data as TData | undefined;
    },
    tagsOf(document, variables) {
      const entry = hit(keyOf(document, variables));
      return entry ? [...entry.tags] : undefined;
    },
    invalidate(tags) {
      const list = [...new Set(tags)];
      // a request on its way may answer with the content from before the change: it is not stored, nor shared
      generation++;
      inflight.clear();
      let dropped = 0;
      if (list.includes('ez-all')) {
        // a whole cache clear: every entry goes, also one whose answer carried no ez-all
        dropped = entries.size;
        entries.clear();
      } else {
        for (const [key, entry] of entries) {
          if (list.some((tag) => entry.tags.has(tag))) {
            entries.delete(key);
            dropped++;
          }
        }
      }
      // a listener that fails does not stop the others
      for (const listener of [...listeners]) {
        try {
          listener(list, dropped);
        } catch (error) {
          reportError(error);
        }
      }
      return dropped;
    },
    clear() {
      generation++;
      inflight.clear();
      entries.clear();
    },
    onInvalidate(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get size() {
      return entries.size;
    },
  };
}
