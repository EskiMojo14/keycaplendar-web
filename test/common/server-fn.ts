import { HttpResponse } from "msw";
import { fromJSON, toCrossJSONAsync } from "seroval";
import type { SerovalJSON } from "seroval";

export async function readServerFnData(request: Request): Promise<unknown> {
  let encoded: unknown;
  if (request.method === "GET") {
    const payload = new URL(request.url).searchParams.get("payload");
    if (payload) encoded = JSON.parse(payload);
  } else if (request.method === "POST") {
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      throw new Error(
        "Only JSON server-function requests are supported; use a custom MSW handler.",
      );
    const body = await request.text();
    if (body) encoded = JSON.parse(body);
  } else {
    throw new Error(`Unsupported server-function method: ${request.method}`);
  }

  if (encoded === undefined) return undefined;
  // Seroval validates its own wire format while decoding the client request.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const payload: unknown = fromJSON(encoded as SerovalJSON);
  if (typeof payload !== "object" || payload === null) {
    throw new Error("Expected an object in the server-function request.");
  }
  return "data" in payload ? payload.data : undefined;
}

export async function respondToServerFn<Data, Result>(
  request: Request,
  handler: (data: NoInfer<Data>) => NoInfer<Result> | Promise<NoInfer<Result>>,
) {
  const data = await readServerFnData(request);
  let result: Result;
  try {
    // The decoded value comes from this server function's typed client.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    result = await handler(data as Data);
  } catch (error) {
    return HttpResponse.json(await toCrossJSONAsync({ error }), {
      headers: { "x-tss-serialized": "true" },
    });
  }
  if (result instanceof Response) return result;
  return HttpResponse.json(await toCrossJSONAsync({ result }), {
    headers: { "x-tss-serialized": "true" },
  });
}
