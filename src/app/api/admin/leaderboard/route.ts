import { hasAdminAccess } from "@/lib/api/admin-auth";
import { fail, ok } from "@/lib/api/http";
import { listBanks } from "@/lib/sheets/bank-registry";
import { getLeaderboardSnapshot } from "@/lib/sheets/leaderboard-repo";

export async function GET(request: Request) {
  if (!hasAdminAccess(request)) return fail("forbidden", 403, "Not authorized.");
  try {
    const banks = await listBanks();
    const requested = new URL(request.url).searchParams.get("bankId");
    const bank = requested ? banks.find(item => item.id === requested) : banks.find(item => item.active);
    if (requested && !bank) return fail("bank_not_found", 404, "Question bank not found.");
    const entries = bank ? (await getLeaderboardSnapshot({ bankId: bank.id, limit: 100 })).top : [];
    return ok({ banks: banks.map(({ id, name, active }) => ({ id, name, active })), bankId: bank?.id ?? null, entries }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Trivia leaderboard failed", error);
    return fail("leaderboard_unavailable", 503, "Could not load the leaderboard.");
  }
}
