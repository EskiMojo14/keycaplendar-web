/** A promise whose state can be read synchronously, in the fields that React's `use` reads. */
export type TrackedPromise<T> = Promise<T> &
  (
    | { status: "pending" }
    | { status: "fulfilled"; value: T }
    | { status: "rejected"; reason: unknown }
  );

/**
 * Records a promise's state on the promise itself, so `use` can read a settled one without
 * suspending. This counts as handling a rejection, so the browser won't report it as unhandled:
 * whatever uses the promise must handle failures.
 */
export function trackPromise<T>(promise: Promise<T>): TrackedPromise<T> {
  const tracked = Object.assign(promise, { status: "pending" as const });
  tracked.then(
    (value) => {
      void Object.assign(promise, { status: "fulfilled", value });
    },
    (reason: unknown) => {
      void Object.assign(promise, { status: "rejected", reason });
    },
  );
  return tracked;
}
