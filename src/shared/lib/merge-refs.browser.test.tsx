import { createRef } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { mergeRefs } from "./merge-refs";

test("merged refs receive the element and each ref is cleaned up correctly", async () => {
  const objectRef = createRef<HTMLDivElement>();
  const callbackRef = vi.fn<(element: HTMLDivElement | null) => void>();
  const cleanup = vi.fn<() => void>();
  const cleanupRef = vi.fn<(element: HTMLDivElement | null) => () => void>(() => cleanup);
  const ref = mergeRefs(objectRef, callbackRef, cleanupRef, null, undefined);
  const result = await page.render(<div ref={ref}>Content</div>);
  const element = page.getByText("Content").element();

  expect(objectRef.current).toBe(element);
  expect(callbackRef).toHaveBeenCalledExactlyOnceWith(element);
  expect(cleanupRef).toHaveBeenCalledExactlyOnceWith(element);

  await result.rerender(<></>);
  expect(objectRef.current).toBeNull();
  expect(callbackRef).toHaveBeenLastCalledWith(null);
  expect(cleanup).toHaveBeenCalledOnce();
  expect(cleanupRef).toHaveBeenCalledOnce();
});
