export const returnDestinationCookie = "sign-in-redirect";

const trailingSlashes = /\/+$/;
const repeatedSlashes = /\/{2,}/g;

export function getReturnDestination(destination: string | undefined, requestUrl: URL): URL {
  const target = new URL("/", requestUrl);
  if (!destination || !URL.canParse(destination, requestUrl)) return target;

  const parsed = new URL(destination, requestUrl);
  let pathname: string;
  try {
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    return target;
  }
  const normalized = new URL("/", requestUrl);
  normalized.pathname = pathname.replaceAll("\\", "/");
  const route = normalized.pathname
    .replace(repeatedSlashes, "/")
    .replace(trailingSlashes, "")
    .toLowerCase();
  if (route === "/sign-in" || route === "/auth/callback") return target;

  target.pathname = parsed.pathname;
  target.search = parsed.search;
  target.hash = parsed.hash;
  return target;
}
