import { integer } from "#/shared/lib/intl/numbers";

export const empty = "No data";

export const pagination = {
  label: "Table pages",
  rowsPerPage: "Rows per page",
  range: (first: number, last: number, total: number) =>
    `${integer.format(first)}–${integer.format(last)} of ${integer.format(total)}`,
  first: "First page",
  previous: "Previous page",
  next: "Next page",
  last: "Last page",
};
