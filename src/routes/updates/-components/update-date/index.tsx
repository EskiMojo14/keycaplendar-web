const formatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

interface UpdateDateProps {
  /** An ISO date, such as `2026-12-24`. */
  date: string;
}

export function UpdateDate({ date }: UpdateDateProps) {
  return <time dateTime={date}>{formatter.format(new Date(date))}</time>;
}
