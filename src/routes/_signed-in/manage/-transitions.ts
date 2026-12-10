const trailingSlashes = /\/+$/;

export function manageTransitionType(from: string, to: string) {
  const fromPath = from.replace(trailingSlashes, "");
  const toPath = to.replace(trailingSlashes, "");
  if (!fromPath.startsWith("/manage/") && fromPath !== "/manage") return undefined;
  if (!toPath.startsWith("/manage/") && toPath !== "/manage") return undefined;

  if (toPath.startsWith(`${fromPath}/`)) return "manage-forward";
  if (fromPath.startsWith(`${toPath}/`)) return "manage-backward";
  return undefined;
}
