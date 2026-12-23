import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { DataTable, type DataTableProps } from ".";
import { createDataTableColumnHelper } from "./table";

interface Row {
  name: string;
}

const helper = createDataTableColumnHelper<Row>();
const columns = helper.columns([helper.accessor("name", { header: "Name", sortFn: "collated" })]);
const rows: Array<Row> = Array.from({ length: 60 }, (_, index) => ({ name: `Set ${index + 1}` }));
const keepPage = { autoResetPageIndex: false };

function TestTable(props: Partial<DataTableProps<Row>>) {
  return <DataTable caption="Sets" data={rows} columns={columns} {...props} />;
}

const range = page.getByRole("status");

test("a changed page size applies, keeping the first visible row in view", async () => {
  const { rerender } = await page.render(<TestTable />);
  await rerender(<TestTable pageSize={25} />);
  await expect.element(range).toHaveTextContent("1–25 of 60");

  await page.getByRole("button", { name: "Next page" }).click();
  await expect.element(range).toHaveTextContent("26–50 of 60");
  await rerender(<TestTable pageSize={10} />);
  await expect.element(range).toHaveTextContent("21–30 of 60");
});

test("shows the last page when the rows shrink below a kept page", async () => {
  const { rerender } = await page.render(<TestTable pageSize={10} options={keepPage} />);
  await page.getByRole("button", { name: "Last page" }).click();
  await expect.element(range).toHaveTextContent("51–60 of 60");

  await rerender(<TestTable pageSize={10} options={keepPage} data={rows.slice(0, 15)} />);
  await expect.element(range).toHaveTextContent("11–15 of 15");
  await expect.element(page.getByRole("cell", { name: "Set 15" })).toBeVisible();

  await page.getByRole("button", { name: "Previous page" }).click();
  await expect.element(range).toHaveTextContent("1–10 of 15");
});
