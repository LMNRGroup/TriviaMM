import { z } from "zod";
import { getKv } from "@/lib/kv/client";
import { hasAdminAccess } from "@/lib/api/admin-auth";
import { fail, ok } from "@/lib/api/http";

const key = "trivia:appearance:v1";
const schema = z.object({
  start:z.string().regex(/^#[0-9a-f]{6}$/i), end:z.string().regex(/^#[0-9a-f]{6}$/i), accent:z.string().regex(/^#[0-9a-f]{6}$/i),
  titleTop:z.string().trim().min(1).max(24), titleBottom:z.string().trim().min(1).max(24),
});
const defaults={start:"#214c24",end:"#132d16",accent:"#f8c14e",titleTop:"MAYAGUEZ",titleBottom:"TRIVIA"};
export async function GET(){
  try { const stored=await getKv().get(key); const parsed=schema.safeParse(stored); return ok({appearance:parsed.success?parsed.data:defaults},{headers:{"Cache-Control":"no-store"}}); }
  catch { return fail("appearance_unavailable",503,"Appearance settings are unavailable."); }
}
export async function POST(request:Request){
  if(!hasAdminAccess(request)) return fail("forbidden",403,"Not authorized.");
  try {const parsed=schema.safeParse(await request.json());if(!parsed.success)return fail("invalid_appearance",400,"Check the colors and title.");await getKv().set(key,parsed.data);return ok({appearance:parsed.data});}
  catch {return fail("appearance_unavailable",503,"Could not save appearance.");}
}
