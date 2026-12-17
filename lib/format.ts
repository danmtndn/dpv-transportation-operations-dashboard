const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
const longDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function formatUsd(amount: string | number): string {
  return usd.format(Number(amount));
}

export function formatUsdCompact(amount: number): string {
  return usdCompact.format(amount);
}

export function subtractMoney(a: string, b: string): string {
  const cents = BigInt(a.replace(".", "")) - BigInt(b.replace(".", ""));
  const sign = cents < BigInt(0) ? "-" : "";
  const abs = (cents < BigInt(0) ? -cents : cents).toString().padStart(3, "0");
  return `${sign}${abs.slice(0, -2)}.${abs.slice(-2)}`;
}

function parseIsoDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDate(value: string): string {
  return longDate.format(parseIsoDate(value));
}

export function formatShortDate(value: string): string {
  return shortDate.format(parseIsoDate(value));
}
