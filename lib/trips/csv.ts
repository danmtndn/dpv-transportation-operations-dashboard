import { subtractMoney } from "@/lib/format";
import { STATUS_LABELS, type Trip } from "./types";

const HEADER = ["Trip ID", "Date", "Route", "Driver", "Passengers", "Revenue (USD)", "Operating cost (USD)", "Profit (USD)", "Status"];

// Spreadsheets run a cell that starts with one of these as a formula
// (CSV injection). Route and driver are free text typed by users.
const FORMULA_START = /^[=+\-@\t\r]/;

/** Free text: neutralise formula starters, then quote. */
export function textCell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return quote(safe);
}

/** Values the app produced itself (codes, dates, numbers): quote only. */
function quote(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

/** RFC 4180 CSV with CRLF line endings and a UTF-8 BOM so Excel reads it correctly. */
export function tripsToCsv(trips: Trip[]): string {
  const lines = [HEADER.map(quote).join(",")];
  for (const trip of trips) {
    lines.push(
      [
        quote(trip.code),
        quote(trip.date),
        textCell(trip.route),
        textCell(trip.driverName),
        quote(String(trip.passengers)),
        quote(trip.revenue),
        quote(trip.operatingCost),
        quote(subtractMoney(trip.revenue, trip.operatingCost)),
        quote(STATUS_LABELS[trip.status]),
      ].join(","),
    );
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}
