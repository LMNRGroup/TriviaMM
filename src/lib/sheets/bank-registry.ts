import { randomInt, randomUUID } from "node:crypto";
import { getSheetsClient, getSpreadsheetId } from "@/lib/sheets/client";
import { withRoomMutationLock } from "@/lib/kv/room-store";

export interface QuestionBank { id: string; name: string; tab: string; active: boolean; }
const REGISTRY = "QuestionBanks";
const HEADERS = ["bank_id", "name", "tab_name", "active"];
const QUESTION_HEADERS = ["question_id", "source_row_id", "prompt", "choice_a", "choice_b", "choice_c", "choice_d", "correct_choice", "category", "difficulty", "tags", "is_active", "category_order", "explanation"];
function validAnswers(value:unknown) { const answers=String(value??"").split(",").map(item=>item.trim()).filter(Boolean);return answers.length>0&&answers.every(item=>["A","B","C","D"].includes(item)); }

let metadataCache: { spreadsheetId: string; expires: number; tabs: Awaited<ReturnType<typeof loadTabs>> } | null = null;
async function loadTabs(spreadsheetId: string) {
  const meta = await getSheetsClient().spreadsheets.get({ spreadsheetId, fields: "sheets(properties(sheetId,title))" });
  return meta.data.sheets ?? [];
}

async function spreadsheet() {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId("questions");
  if (!metadataCache || metadataCache.spreadsheetId !== spreadsheetId || metadataCache.expires <= Date.now()) {
    metadataCache = { spreadsheetId, tabs: await loadTabs(spreadsheetId), expires: Date.now() + 30_000 };
  }
  return { sheets, spreadsheetId, tabs: metadataCache.tabs };
}

export async function listBanks(): Promise<QuestionBank[]> {
  const {sheets, spreadsheetId, tabs} = await spreadsheet();
  if (!tabs.some(tab => tab.properties?.title === REGISTRY)) {
    // The original Questions tab is JUSTAS until the registry is initialized.
    if (!tabs.some(tab => tab.properties?.title === "Questions")) throw new Error("Question bank registry is missing.");
    return [{id:"justas",name:"JUSTAS",tab:"Questions",active:true}];
  }
  const result = await sheets.spreadsheets.values.get({spreadsheetId,range:`${REGISTRY}!A2:D6`});
  return (result.data.values ?? []).filter(row => row[0] && row[1] && row[2]).map(row => ({id:String(row[0]),name:String(row[1]),tab:String(row[2]),active:String(row[3]).toLowerCase()==="true"}));
}

export async function initializeRegistry() {
  const {sheets, spreadsheetId, tabs} = await spreadsheet();
  if (tabs.some(tab => tab.properties?.title === REGISTRY)) return;
  if (!tabs.some(tab => tab.properties?.title === "Questions")) throw new Error("JUSTAS questions not found.");
  const sheetId=randomInt(1,2147483647);
  await sheets.spreadsheets.batchUpdate({spreadsheetId,requestBody:{requests:[
    {addSheet:{properties:{sheetId,title:REGISTRY}}},
    {updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[HEADERS,["justas","JUSTAS","Questions","TRUE"]].map(values=>({values:values.map(value=>({userEnteredValue:{stringValue:value}}))})),fields:"userEnteredValue"}},
  ]}});
  metadataCache = null;
}

export async function mutateBanks<T>(action: (banks:QuestionBank[])=>Promise<T>): Promise<T> {
  return withRoomMutationLock("TRIVIA_BANKS", async () => {
    try { await initializeRegistry(); return await action(await listBanks()); }
    finally { metadataCache = null; }
  });
}

export async function createBank(name:string) {
  return mutateBanks(async banks => {
    name=name.trim();
    if (!name || name.length>60) throw new Error("Enter a bank name up to 60 characters.");
    if (banks.length>=5) throw new Error("Maximum of five banks reached.");
    if (banks.some(bank=>bank.name.toLowerCase()===name.toLowerCase())) throw new Error("That name is already in use.");
    const id=randomUUID(), tab=`Bank_${id.replaceAll("-","")}`;
    const {sheets,spreadsheetId,tabs}=await spreadsheet();
    const registrySheetId=tabs.find(item=>item.properties?.title===REGISTRY)?.properties?.sheetId;
    if(registrySheetId == null)throw new Error("Question bank registry is missing.");
    const sheetId=randomInt(1,2147483647);
    await sheets.spreadsheets.batchUpdate({spreadsheetId,requestBody:{requests:[
      {addSheet:{properties:{sheetId,title:tab}}},
      {updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[{values:QUESTION_HEADERS.map(value=>({userEnteredValue:{stringValue:value}}))}],fields:"userEnteredValue"}},
      {appendCells:{sheetId:registrySheetId,rows:[{values:[id,name,tab,"FALSE"].map(value=>({userEnteredValue:{stringValue:value}}))}],fields:"userEnteredValue"}},
    ]}});
    return {id,name,tab,active:false};
  });
}

export async function activateBank(id:string) {
  return mutateBanks(async banks=>{
    const bank=banks.find(item=>item.id===id);if(!bank)throw new Error("Bank not found.");
    const {sheets,spreadsheetId}=await spreadsheet();
    const result=await sheets.spreadsheets.values.get({spreadsheetId,range:`'${bank.tab}'!A2:N101`});
    const count=(result.data.values??[]).filter(row=>row[0]&&row[2]&&row.slice(3,7).length===4&&row.slice(3,7).every(Boolean)&&validAnswers(row[7])&&String(row[11]??"true").toLowerCase()!=="false").length;
    if(count<5)throw new Error("Add at least five complete questions before using this bank.");
    await sheets.spreadsheets.values.update({spreadsheetId,range:`${REGISTRY}!A2:D${banks.length+1}`,valueInputOption:"RAW",requestBody:{values:banks.map(item=>[item.id,item.name,item.tab,item.id===id?"TRUE":"FALSE"])}});
    return bank;
  });
}

export async function readBankQuestions(id:string) {
  const bank=(await listBanks()).find(item=>item.id===id);if(!bank)throw new Error("Bank not found.");
  const {sheets,spreadsheetId}=await spreadsheet();
  const response=await sheets.spreadsheets.values.get({spreadsheetId,range:`'${bank.tab}'!A2:N101`});
  return (response.data.values??[]).filter(row=>row[0]);
}

export async function listBanksWithQuestions() {
  const banks=await listBanks();
  if(!banks.length)return [];
  const {sheets,spreadsheetId}=await spreadsheet();
  const ranges=banks.map(bank=>`'${bank.tab.replaceAll("'","''")}'!A2:N101`);
  const response=await sheets.spreadsheets.values.batchGet({spreadsheetId,ranges});
  return banks.map((bank,index)=>({...bank,questions:(response.data.valueRanges?.[index]?.values??[]).filter(row=>row[0])}));
}

export async function saveBankQuestion(id:string, row:string[]) {
  return mutateBanks(async banks=>{
    const bank=banks.find(item=>item.id===id);if(!bank)throw new Error("Bank not found.");
    if(row.length!==14 || !row[0] || !row[2]?.trim() || row.slice(3,7).some(value=>!value?.trim()) || !/^[ABCD]$/.test(row[7]))throw new Error("Complete the question, all four answers, and select exactly one correct answer.");
    const {sheets,spreadsheetId}=await spreadsheet();
    const range=`'${bank.tab}'!A2:N101`, existing=(await sheets.spreadsheets.values.get({spreadsheetId,range})).data.values??[];
    const index=existing.findIndex(item=>item[0]===row[0]);
    if(index<0 && existing.length>=100)throw new Error("Maximum of 100 questions reached.");
    if(index<0) await sheets.spreadsheets.values.append({spreadsheetId,range,valueInputOption:"RAW",requestBody:{values:[row]}});
    else await sheets.spreadsheets.values.update({spreadsheetId,range:`'${bank.tab}'!A${index+2}:N${index+2}`,valueInputOption:"RAW",requestBody:{values:[row]}});
    return row;
  });
}

export async function deleteBank(id:string) {
  return mutateBanks(async banks=>{
    const index=banks.findIndex(item=>item.id===id);if(index<0)throw new Error("Bank not found.");
    const bank=banks[index];
    const {sheets,spreadsheetId,tabs}=await spreadsheet();
    const registryId=tabs.find(item=>item.properties?.title===REGISTRY)?.properties?.sheetId;
    const questionId=tabs.find(item=>item.properties?.title===bank.tab)?.properties?.sheetId;
    if(registryId==null || questionId==null)throw new Error("Bank storage is missing.");
    await sheets.spreadsheets.batchUpdate({spreadsheetId,requestBody:{requests:[
      {deleteSheet:{sheetId:questionId}},
      {deleteDimension:{range:{sheetId:registryId,dimension:"ROWS",startIndex:index+1,endIndex:index+2}}},
    ]}});
    return {deleted:true};
  });
}
