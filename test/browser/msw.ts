import { http } from "msw";

import { respondToServerFn } from "#test/common/server-fn";

interface ServerFunction<Data, Result> {
  (options: { data: Data }): Promise<Result>;
  url: string;
  method: "GET" | "POST";
}

export function mockServerFn<const Data, const Result>(
  serverFn: ServerFunction<Data, Result>,
  handler: (data: NoInfer<Data>) => NoInfer<Result> | Promise<NoInfer<Result>>,
) {
  return http.all(serverFn.url, ({ request }) => {
    if (request.method !== serverFn.method) {
      throw new Error(`Expected ${serverFn.method}, received ${request.method}.`);
    }
    return respondToServerFn<Data, Result>(request, handler);
  });
}
