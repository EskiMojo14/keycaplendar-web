import { http, HttpResponse, type DefaultBodyType } from "msw";

interface CreatableRowsOptions<Row, Body> {
  /** The table's REST endpoint, which creates rows and, without `listRpcUrl`, lists them. */
  url: string;
  /** The database function that lists the rows, when they aren't read from the table. */
  listRpcUrl?: string;
  rows: ReadonlyArray<Row>;
  /** Fills in what the database adds to a created row. */
  toRow: (body: Body) => Row;
}

/** Mocks a table for one story, listing the initial rows and any the story creates. */
export function creatableRows<Row, Body extends DefaultBodyType>({
  url,
  listRpcUrl,
  rows: initialRows,
  toRow,
}: CreatableRowsOptions<Row, Body>) {
  const rows = [...initialRows];
  const list = () => HttpResponse.json(rows);

  return [
    listRpcUrl === undefined ? http.get(url, list) : http.post(listRpcUrl, list),
    http.post<never, Body>(url, async ({ request }) => {
      rows.push(toRow(await request.json()));
      return new HttpResponse(null, { status: 201 });
    }),
  ];
}
