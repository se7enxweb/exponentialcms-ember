/**
 * Live invalidation without a webhook: a subscription to the content events of the site (Server-Sent Events) drops the
 * entries of the store whose cache tags an event names.
 */

import { tagsForEvent, type ContentEvent, type ExponentialClient } from '@exponentialcms/client';
import type { ExponentialStore } from './store.js';

/** What subscribeToChanges() uses of a client. */
export type SubscribeClient = Pick<ExponentialClient, 'subscribe'>;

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

/** The subscription document of these options; the filters travel as variables. */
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
 * Follows the content events of the site and invalidates the store by their tags; a cache clear drops everything.
 * Returns stop() and a promise that settles when the subscription ends.
 *
 *   // app/services/exponential.js
 *   constructor() {
 *     super(...arguments);
 *     this.changes = subscribeToChanges(this.client, this.store);
 *     this.store.onInvalidate(() => this.router.refresh());
 *   }
 *   willDestroy() { this.changes.stop(); }
 *
 * The server allows anonymous subscriptions only when AnonymousSubscriptions is on: in the browser, sign in as the
 * visitor (never with an API key, which a page would make public).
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
