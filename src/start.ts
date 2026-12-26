import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";

import { htmlCacheMiddleware } from "#/shared/lib/html-cache";
import { formatServerTiming } from "#/shared/lib/supabase/server-timing";

let isFirstRequest = true;

// Streamed documents report the time until their headers are sent.
const serverTimingMiddleware = createMiddleware().server(async ({ next }) => {
  // performance.now() counts from process start, so a new instance reports its startup time.
  const start = performance.now();
  const startup = isFirstRequest
    ? formatServerTiming({ name: "boot", description: "Process start to app", duration: start })
    : undefined;
  isFirstRequest = false;
  const result = await next();
  const timing = [
    startup,
    formatServerTiming({
      name: "app",
      description: "Until response headers",
      duration: performance.now() - start,
    }),
  ]
    .filter(Boolean)
    .join(", ");
  try {
    result.response.headers.append("Server-Timing", timing);
    return result;
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    // Responses such as Response.redirect() have immutable headers.
    const response = new Response(result.response.body, result.response);
    response.headers.append("Server-Timing", timing);
    return { ...result, response };
  }
});

const csrfMiddleware = createCsrfMiddleware({
  filter: (context) => context.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, serverTimingMiddleware, htmlCacheMiddleware],
}));
