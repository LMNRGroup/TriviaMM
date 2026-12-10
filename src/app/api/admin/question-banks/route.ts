import { z } from "zod";
import { ok, fail } from "@/lib/api/http";
import { hasAdminAccess } from "@/lib/api/admin-auth";
import { activateBank, createBank, deleteBank, listBanksWithQuestions, readBankQuestions, saveBankQuestion } from "@/lib/sheets/bank-registry";

const schema=z.discriminatedUnion("action",[
  z.object({action:z.literal("create"),name:z.string().trim().min(1).max(60)}),
  z.object({action:z.literal("activate"),bankId:z.string().min(1)}),
  z.object({action:z.literal("delete"),bankId:z.string().min(1)}),
  z.object({action:z.literal("save"),bankId:z.string().min(1),row:z.array(z.string()).length(14)}),
]);
export async function GET(request:Request){
  if(!hasAdminAccess(request))return fail("forbidden",403,"Not authorized.");
  try{const url=new URL(request.url),id=url.searchParams.get("bankId");return ok(id?{questions:await readBankQuestions(id)}:{banks:await listBanksWithQuestions()});}
  catch(error){console.error("bank read error",error);return fail("bank_unavailable",503,"Could not load question banks.");}
}
export async function POST(request:Request){
  if(!hasAdminAccess(request))return fail("forbidden",403,"Not authorized.");
  try{const parsed=schema.safeParse(await request.json());if(!parsed.success)return fail("invalid_request",400,"Invalid bank request.");const data=parsed.data;
    const result=data.action==="create"?await createBank(data.name):data.action==="activate"?await activateBank(data.bankId):data.action==="delete"?await deleteBank(data.bankId):await saveBankQuestion(data.bankId,data.row);
    return ok({result});
  }catch(error){return fail("bank_error",400,error instanceof Error?error.message:"Could not update question bank.");}
}
