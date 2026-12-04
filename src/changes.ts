/**
 * Live invalidation without a webhook: a subscription to the content events of the site (Server-Sent Events) drops the
 * entries of the store whose cache tags an event names.
 */

import { tagsForEvent, type ContentEvent, type ExponentialClient } from '@exponentialcms/client';
import type { ExponentialStore } from './store.js';

/**
 * What {@link subscribeToChanges} uses of a client: `subscribe()`. An `ExponentialClient` fits.
 *
 * @example
 * ```ts
 * import type { SubscribeClient } from '@exponentialcms/ember';
 *
 * const silent: SubscribeClient = { subscribe: async function* () {} };
 * ```
 */
export type SubscribeClient = Pick<ExponentialClient, 'subscribe'>;

/**
 * The options of {@link subscribeToChanges}: filters (`classes`, `subtreeId`), a `signal`, and the `onEvent` and
 * `onError` callbacks.
 *
 * @example
 * ```ts
 * import { subscribeToChanges, type SubscribeToChangesOptions } from '@exponentialcms/ember';
 *
 * const controller = new AbortController();
 * const options: SubscribeToChangesOptions = {
 *   classes: ['ng_article'],
 *   subtreeId: 2,
 *   signal: controller.signal,
 *   onEvent: (event, tags) => console.log(event.event, event.objectId, tags),
 *   onError: (error) => console.warn('live updates', error),
 * };
 * const changes = subscribeToChanges(client, store, options);
 * ```
 */
export interface SubscribeToChangesOptions {
  /** Only content of these class identifiers. */
  classes?: string[];
  /** Only content at or below this node. */
  subtreeId?: number;
  /** Stops the subscription. */
  signal?: AbortSignal;
  /** Called with each event and the tags it dropped. */
  onEvent?: (event: ContentEvent, tags: string[]) => void;
  /**
   * Called with an error of onEvent or of the store (the subscription goes on), and when the subscription fails for
   * good after the client's retries. Default: console.error.
   */
  onError?: (error: unknown) => void;
}

/** The fields of an event that tagsForEvent() reads. */
const EVENT_FIELDS = 'id event time objectId nodeIds mainNodeId parentNodeIds oldParentNodeId newParentNodeId';

/**
 * The subscription document {@link subscribeToChanges} sends, and its variables: `contentEvents` with the fields
 * `tagsForEvent()` reads; the filters travel as variables.
 *
 * @param options - `classes` and `subtreeId`.
 *
 * @example
 * ```ts
 * import { changesDocument } from '@exponentialcms/ember';
 *
 * const { document, variables } = changesDocument({ classes: ['ng_article'] });
 * // document: 'subscription ExponentialChanges($classes: [String!]) { contentEvents(classes: $classes) { id event time ... } }'
 * // variables: { classes: ['ng_article'] }
 * ```
 */
export function changesDocument(options: Pick<SubscribeToChangesOptions, 'classes' | 'subtreeId'> = {}): { document: string; variables: Record<string, unknown> } {
  const declarations: string[] = [];
  const args: string[] = [];
  const variables: Record<string, unknown> = {};
  if (options.classes !== undefined) {
    declarations.push('$classes: [String!]');
    args.push('classes: $classes');
    variables['classes'] = options.classes;
  }
  if (options.subtreeId !== undefined) {
    declarations.push('$subtreeId: Int');
    args.push('subtreeId: $subtreeId');
    variables['subtreeId'] = options.subtreeId;
  }
  const declared = declarations.length ? `(${declarations.join(', ')})` : '';
  const called = args.length ? `(${args.join(', ')})` : '';
  return { document: `subscription ExponentialChanges${declared} { contentEvents${called} { ${EVENT_FIELDS} } }`, variables };
}

/**
 * Follows the content events of the site over a subscription (Server-Sent Events) and invalidates the store by their
 * cache tags; a cache clear on the site (or an event without ids) invalidates `ez-all`. Errors of `onEvent` or of the
 * store are reported and the subscription goes on. Returns `stop()` and `done`, a promise that settles when the
 * subscription ends (it never rejects). The server allows anonymous subscriptions only with `AnonymousSubscriptions`:
 * in a browser, sign in as the visitor, never with an API key.
 *
 * @param client - An `ExponentialClient`, or anything with `subscribe()`.
 * @param store - Anything with `invalidate(tags)`; usually the store of {@link createExponentialStore}.
 * @param options - See {@link SubscribeToChangesOptions}.
 *
 * @example
 * ```ts
 * import { subscribeToChanges } from '@exponentialcms/ember';
 *
 * // app/services/exponential.js, in the constructor:
 * const changes = subscribeToChanges(client, store);
 * store.onInvalidate(() => console.log('refresh the current route'));
 * // in willDestroy():
 * changes.stop();
 * await changes.done;
 * ```
 */
export function subscribeToChanges(
  client: SubscribeClient,
  store: Pick<ExponentialStore, 'invalidate'>,
  options: SubscribeToChangesOptions = {},
): { stop(): void; done: Promise<void> } {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (options.signal?.aborted) {
    controller.abort();
  } else {
    options.signal?.addEventListener('abort', abort, { once: true });
  }
  const { document, variables } = changesDocument(options);
  const report = options.onError ?? ((error: unknown) => console.error('@exponentialcms/ember: live updates', error));
  const done = (async () => {
    try {
      for await (const message of client.subscribe<{ contentEvents: ContentEvent | null }>(document, variables, { signal: controller.signal })) {
        const event = message.data?.contentEvents;
        if (!event) continue;
        // a cache clear on the site (and an event without ids) drops the whole store
        const found = event.event === 'clear' ? [] : tagsForEvent(event);
        const tags = found.length > 0 ? found : ['ez-all'];
        // a failing store or onEvent is reported, and the next events still arrive
        try {
          store.invalidate(tags);
        } catch (error) {
          report(error);
        }
        try {
          options.onEvent?.(event, tags);
        } catch (error) {
          report(error);
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        report(error);
      }
    } finally {
      options.signal?.removeEventListener('abort', abort);
    }
  })();
  return { stop: abort, done };
}
