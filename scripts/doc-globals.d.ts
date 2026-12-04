// Ambient names the documentation's code blocks may use without setting them up first (scripts/check-doc-blocks.mjs
// type-checks every block with these files). Each stands for something your own Ember app has.
import type { ExponentialClient } from '@exponentialcms/client';
import type { ExponentialStore } from '@exponentialcms/ember';

declare global {
  /** The client of your app's exponential service. */
  const client: ExponentialClient;
  /** The store of your app's exponential service (`createExponentialStore(client)`). */
  const store: ExponentialStore;
}

export {};
