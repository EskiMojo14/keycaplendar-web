import { http } from "msw";

import { respondToServerFn } from "#test/common/server-fn";

interface ServerFnRef<Data, Result> {
  url: string;
  types?: { data: Data; result: Result };
}

type AnyServerFn = (...args: Array<never>) => Promise<unknown>;
type ServerFnData<Fn extends AnyServerFn> =
  NonNullable<Parameters<Fn>[0]> extends { data?: infer Data } ? Data : undefined;

export function serverFnRef<Fn extends AnyServerFn>(
  url: string,
): ServerFnRef<ServerFnData<Fn>, Awaited<ReturnType<Fn>>> {
  return { url };
}

export function mockServerFn<const Data, const Result>(
  serverFn: ServerFnRef<Data, Result>,
  handler: (
    data: NoInfer<Data>,
  ) => NoInfer<Result> | Response | Promise<NoInfer<Result> | Response>,
) {
  return http.all(serverFn.url, ({ request }) =>
    respondToServerFn<Data, Result | Response>(request, handler),
  );
}
