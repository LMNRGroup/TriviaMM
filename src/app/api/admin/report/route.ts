import { hasAdminAccess } from "@/lib/api/admin-auth";
import { fail, ok } from "@/lib/api/http";
import { getSheetRange, getSheetsClient, getSpreadsheetId } from "@/lib/sheets/client";

// Dashboard counter reset; historical registrations remain in the sheet and reports.
const registrationCounterStart = Date.parse("2026-12-12T21:34:06Z");

export async function GET(request: Request) {
  if (!hasAdminAccess(request)) return fail("forbidden", 403, "Not authorized.");
  try {
    const sheets = getSheetsClient();
    const [playersRange, matchesRange] = await Promise.all([getSheetRange("players", "A:S"), getSheetRange("matches", "A:P")]);
    const [players, matches] = await Promise.all([
      sheets.spreadsheets.values.get({ spreadsheetId: getSpreadsheetId("players"), range: playersRange }),
      sheets.spreadsheets.values.get({ spreadsheetId: getSpreadsheetId("matches"), range: matchesRange }),
    ]);
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Puerto_Rico", year: "numeric", month: "2-digit", day: "2-digit" });
    const today = date.format(new Date());
    const isToday = (value: unknown) => { const d = new Date(String(value || "")); return !Number.isNaN(d.getTime()) && date.format(d) === today; };
    const registrations = (players.data.values || []).slice(1).filter(row => isToday(row[7]));
    const games = (matches.data.values || []).slice(1).filter(row => row[3] === "completed" && isToday(row[5]));
    const emails = registrations.filter(row => String(row[6]).toLowerCase() === "true" && row[4]).map(row => String(row[4]));
    const reportText = [`TRIVIA APP - DAILY REPORT`, `Date: ${today} (Puerto Rico)`, ``, `Registrations: ${registrations.length}`, `Games completed: ${games.length}`, `Newsletter opt-ins: ${emails.length}`, ``, `Newsletter emails:`, ...(emails.length ? emails.map(email => `- ${email}`) : ["None today."])].join("\n");
    return ok({ reportText, summary: { players: (players.data.values || []).slice(1).filter(row => Date.parse(String(row[7] || "")) >= registrationCounterStart).length, games: (matches.data.values || []).slice(1).filter(row => row[3] === "completed").length } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Trivia report failed", error);
    return fail("report_unavailable", 503, "Could not load the Trivia report.");
  }
}
