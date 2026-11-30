const dateTimeOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h12",
} satisfies Intl.DateTimeFormatOptions;

const localFormatter = new Intl.DateTimeFormat("en-GB", dateTimeOptions);
const utcFormatter = new Intl.DateTimeFormat("en-GB", { ...dateTimeOptions, timeZone: "UTC" });

export function formatDateTime(value: Date | string | undefined, timeZone?: "UTC"): string {
  if (!value) return "—";

  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";

  const formatter = timeZone === "UTC" ? utcFormatter : localFormatter;
  const formatted = formatter.formatToParts(date)
    .map((part) => part.type === "dayPeriod" ? part.value.toUpperCase() : part.value)
    .join("");

  return timeZone === "UTC" ? `${formatted} UTC` : formatted;
}
