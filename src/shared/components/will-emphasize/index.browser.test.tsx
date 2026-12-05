import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { WillEmphasize } from "./index";

test("measuring text does not duplicate string or number labels in accessible names", async () => {
  await page.render(
    <>
      <button type="button">
        <WillEmphasize>Calendar</WillEmphasize>
      </button>
      <button type="button">
        <WillEmphasize>{42}</WillEmphasize>
      </button>
    </>,
  );

  await expect
    .element(page.getByRole("button", { name: "Calendar", exact: true }))
    .toHaveAccessibleName("Calendar");
  await expect
    .element(page.getByRole("button", { name: "42", exact: true }))
    .toHaveAccessibleName("42");
});
