const listPath = /^\/updates\/?$/;
const postPath = /^\/updates\/[^/]+\/?$/;

/** Marks navigation between the list and a post, so the post's author, title, date, and image move between them. */
export function updateTransitionType(from: string, to: string) {
  const opening = listPath.test(from) && postPath.test(to);
  const returning = postPath.test(from) && listPath.test(to);
  return opening || returning ? "update-post" : undefined;
}

/** Pairs a piece of a post in the list with the same piece on the post's page. */
export function updateTransitionStyle(slug: string, piece: "author" | "title" | "date" | "image") {
  return { "--update-post-transition": `update-${slug}-${piece}` };
}
