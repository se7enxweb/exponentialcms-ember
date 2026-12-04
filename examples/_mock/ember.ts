/**
 * Stand-ins for the few parts of Ember the examples need, so they run on Node without an Ember app: a service holder
 * (Ember's Service has a constructor and willDestroy()), a router with refresh(), and a route with a model() hook.
 * In your app these are `@ember/service`, the router service and `@ember/routing/route`.
 */

/** A stand-in for Ember's Service: a class with willDestroy(). */
export class Service {
  willDestroy(): void {}
}

/** A stand-in for Ember's router service: counts refresh() calls (in Ember it runs the model hooks again). */
export class RouterStandIn {
  refreshes = 0;
  refresh(): void {
    this.refreshes++;
  }
}

/** Waits for pending promise callbacks and timers of zero delay. */
export const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
