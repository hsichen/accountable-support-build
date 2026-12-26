/** "42 min", "3.5 hours" or "2 days". */
export function duration(hours: number): string {
  const minutes = Math.round(hours * 60);
  if (minutes < 60) return `${minutes} min`;
  const inHours = oneDecimal(hours);
  if (inHours < 24) return plural(inHours, "hour");
  return plural(oneDecimal(hours / 24), "day");
}

/** "21 Dec", from a date without a time. */
export function weekLabel(start: string): string {
  return new Date(`${start}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
