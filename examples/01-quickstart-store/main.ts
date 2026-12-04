// A store for route model() hooks: the first load asks the site, the second answers from the store.
import assert from 'node:assert/strict';
import { createClient, gql } from '@exponentialcms/client';
import { createExponentialStore } from '@exponentialcms/ember';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Article: (request) => ({
      data: { node: { name: `Article ${String(request.variables?.['id'])}` } },
      cacheTags: ['ez-all', 'c312', 'l868', 'pl556'],
    }),
  },
});
const client = createClient({ url: 'https://www.example.com', siteaccess: 'site', fetch: site.fetch });
const store = createExponentialStore(client);

const ARTICLE = gql<{ node: { name: string } | null }, { id: number }>`
  query Article($id: Int) { node(id: $id) { name } }
`;

// what app/routes/article.js does: model(params) { return this.exponential.store.load(ARTICLE, { id: Number(params.id) }); }
const model = (params: { id: string }) => store.load(ARTICLE, { id: Number(params.id) });

const first = await model({ id: '868' });
const second = await model({ id: '868' });
show(first.node?.name, 'requests:', site.requests.length);

assert.equal(first.node?.name, 'Article 868');
assert.equal(second, first, 'the same stored object');
assert.equal(site.requests.length, 1);
assert.equal(store.size, 1);
