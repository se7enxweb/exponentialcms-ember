// With FastBoot, every request gets its own service, so every visitor gets their own store.
import assert from 'node:assert/strict';
import { bearerToken, createClient } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Account: (request) => ({ data: { currentUser: { name: request.headers.get('Authorization') === 'Bearer anna' ? 'Anna' : 'Ben' } } }),
  },
});

// what FastBoot does: a new service instance (and so a new store) per request
function serviceForRequest(visitorToken: string) {
  const client = createClient({ url: 'https://www.example.com', auth: bearerToken(visitorToken), fetch: site.fetch });
  return { store: createExponentialStore(client) };
}

const ACCOUNT = 'query Account { currentUser { name } }';
const anna = await serviceForRequest('anna').store.load<{ currentUser: { name: string } }>(ACCOUNT);
const ben = await serviceForRequest('ben').store.load<{ currentUser: { name: string } }>(ACCOUNT);
show(anna.currentUser.name, ben.currentUser.name);
assert.equal(anna.currentUser.name, 'Anna');
assert.equal(ben.currentUser.name, 'Ben', 'one visitor never sees another visitor\'s stored answer');
assert.equal(site.requests.length, 2);
