export function createDisposablePromise() {
  const deferred = Promise.withResolvers<void>();

  return {
    ...deferred,
    [Symbol.dispose]() {
      deferred.resolve();
    },
  };
}
