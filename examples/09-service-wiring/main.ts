// The service of an Ember app, as the README's quick start writes it, run with stand-ins for Ember.
import assert from 'node:assert/strict';
import { createClient, type ExponentialClient } from '@exponentialcms/client';
import {
  createExponentialStore,
  subscribeToChanges,
  type ExponentialStore,
  type QueryClient,
  type SubscribeClient,
} from '@exponentialcms/ember';
import { mockSite, show } from '../_mock/site.js';
import { RouterStandIn, Service } from '../_mock/ember.js';

const site = mockSite({
  operations: {
    Article: () => ({ data: { name: 'Article' }, cacheTags: ['ez-all', 'c312', 'l868'] }),
    ExponentialChanges: () => ({ events: [{ id: '1', data: { data: { contentEvents: { id: 'e', event: 'publish', time: 't', objectId: 312 } } } }, { event: 'complete' }] }),
  },
});

// app/services/exponential.js (without decorators: the router is passed in)
class ExponentialService extends Service {
  client: ExponentialClient;
  store: ExponentialStore;
  changes: { stop(): void; done: Promise<void> };
  constructor(readonly router: RouterStandIn) {
    super();
    this.client = createClient({ url: 'https://www.example.com', siteaccess: 'site', fetch: site.fetch });
    this.store = createExponentialStore(this.client);
    this.changes = subscribeToChanges(this.client, this.store);
    this.store.onInvalidate(() => this.router.refresh());
  }
  override willDestroy(): void {
    super.willDestroy();
    this.changes.stop();
  }
}

const router = new RouterStandIn();
const service = new ExponentialService(router);
await service.store.load('query Article { a }');
await service.changes.done;
show('router refreshes:', router.refreshes);
assert.equal(router.refreshes, 1, 'the event refreshed the current route');
service.willDestroy();

// the structural types: any object with execute() / subscribe() works, e.g. a test double
const fakeQuery: QueryClient = { execute: async () => ({ data: 1 }) as never };
const fakeSubscribe: SubscribeClient = { subscribe: async function* () {} };
assert.equal(await createExponentialStore(fakeQuery).load('{ a }'), 1);
await subscribeToChanges(fakeSubscribe, createExponentialStore(fakeQuery)).done;
