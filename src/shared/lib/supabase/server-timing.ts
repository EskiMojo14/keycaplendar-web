import { appendResponseHeader } from "@tanstack/react-start/server";

export interface ServerTimingEntry {
  name: string;
  duration: number;
  description?: string;
}

export function formatServerTiming({ name, duration, description }: ServerTimingEntry) {
  const descriptionPart = description ? `;desc="${description.replaceAll('"', "'")}"` : "";
  return `${name}${descriptionPart};dur=${duration.toFixed(1)}`;
}

// Entries recorded after a streamed response has sent its headers are dropped.
export function recordServerTiming(entry: ServerTimingEntry) {
  appendResponseHeader("Server-Timing", formatServerTiming(entry));
}

export const timedFetch: typeof fetch = async (input, init) => {
  const start = performance.now();
  try {
    return await fetch(input, init);
  } finally {
    const url = new URL(input instanceof Request ? input.url : input);
    recordServerTiming({
      name: "supabase",
      description: url.pathname,
      duration: performance.now() - start,
    });
  }
};
