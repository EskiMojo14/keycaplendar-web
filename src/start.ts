import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";

import { htmlCacheMiddleware } from "#/shared/lib/html-cache";
import { formatServerTiming } from "#/shared/lib/server-timing";

// Streamed documents report the time until their headers are sent.
const serverTimingMiddleware = createMiddleware().server(async ({ next }) => {
  const start = performance.now();
  const result = await next();
  result.response.headers.append(
    "Server-Timing",
    formatServerTiming({
      name: "app",
      description: "Until response headers",
      duration: performance.now() - start,
    }),
  );
  return result;
});

const csrfMiddleware = createCsrfMiddleware({
  filter: (context) => context.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, serverTimingMiddleware, htmlCacheMiddleware],
}));
