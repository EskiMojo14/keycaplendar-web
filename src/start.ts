import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";

import { htmlCacheMiddleware } from "#/shared/lib/html-cache";
import { formatServerTiming } from "#/shared/lib/server-timing";

// Streamed documents report the time until their headers are sent.
const serverTimingMiddleware = createMiddleware().server(async ({ next }) => {
  const start = performance.now();
  const result = await next();
  const duration = performance.now() - start;
  const timing = formatServerTiming({
    name: "app",
    description: "Until response headers",
    duration,
  });
  const { body, headers, status, statusText } = result.response;
  // Responses such as OAuth redirects can have immutable headers.
  const responseHeaders = new Headers(headers);
  responseHeaders.append("Server-Timing", timing);
  const response = new Response(body, { headers: responseHeaders, status, statusText });
  return { ...result, response };
});

const csrfMiddleware = createCsrfMiddleware({
  filter: (context) => context.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, serverTimingMiddleware, htmlCacheMiddleware],
}));
