import type { Question } from "@/lib/types/game";
import { listBanks } from "@/lib/sheets/bank-registry";
import { hasSheetsConfig } from "@/lib/utils/env";
import { getSheetsClient, getSpreadsheetId } from "@/lib/sheets/client";

function shuffle<T>(items: T[]) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const current = copy[index];
    copy[index] = copy[swapIndex];
    copy[swapIndex] = current;
  }

  return copy;
}

function parseQuestionRow(row: string[]): Question | null {
  const correctChoices = String(row[7] || "").split(",").map(choice=>choice.trim()).filter(Boolean);
  if (!row[0] || !row[2] || !correctChoices.length || correctChoices.some(choice=>!["A", "B", "C", "D"].includes(choice)) || row.slice(3, 7).length !== 4 || row.slice(3, 7).some((choice) => !choice?.trim())) {
    return null;
  }

  const isActive = (row[11] ?? "true").toLowerCase() !== "false";

  if (!isActive) {
    return null;
  }

  return {
    questionId: row[0],
    sourceRowId: row[1] ?? row[0],
    prompt: row[2],
    choices: {
      A: row[3] ?? "",
      B: row[4] ?? "",
      C: row[5] ?? "",
      D: row[6] ?? "",
    },
    correctChoice: correctChoices[0] as Question["correctChoice"],
    correctChoices: correctChoices as Question["correctChoice"][],
    categoryOrder: row[12] ? Number(row[12]) : undefined,
    category: row[8] || undefined,
    explanation: row[13] || undefined,
    difficulty: (row[9] as Question["difficulty"]) || undefined,
    tags: row[10] ? row[10].split(",").map((value) => value.trim()).filter(Boolean) : undefined,
    isActive,
  };
}

export async function getActiveQuestions() {
  if (!hasSheetsConfig()) {
    throw new Error("Google Sheets is not configured for questions.");
  }

  const sheets = getSheetsClient();
  const banks = await listBanks();
  const active = banks.filter(bank => bank.active);
  if (active.length !== 1) throw new Error("Select exactly one active question bank.");
  const bank = active[0];
  const range = `'${bank.tab.replaceAll("'", "''")}'!A1:N101`;
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: getSpreadsheetId("questions"),
    range,
  });
  const [, ...dataRows] = response.data.values ?? [];
  return dataRows.map(parseQuestionRow).filter((question): question is Question => question !== null).map(question => ({...question,bankId:bank.id}));
}

export async function getRandomQuestions(count: number) {
  const questions = await getActiveQuestions();

  if (questions.length < 5) throw new Error("The question bank needs at least five complete active questions.");
  return shuffle(questions).slice(0, Math.min(count, questions.length));
}
