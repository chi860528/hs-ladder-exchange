// Node.js 24  ·  node pr338-season.mjs <PR #1 的專案根目錄>
// 只載入行情模組。所有行情、兌換事件、時鐘、名冊及儲存介面均在記憶體內。
// 成功保留 AP 決策權時退出碼為 0，提前換季時為 1，測試設定有誤時為 2。
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {isDeepStrictEqual} from "node:util";

async function run(root) {
  if (!root || process.argv.length !== 3) throw Error("用法：node pr338-season.mjs <PR #1 的專案根目錄>");
  let fetchCalls = 0;
  globalThis.fetch = async () => {fetchCalls++; throw Error("離線測試禁止連線")};
  const load = name => import(pathToFileURL(resolve(root, name)).href);
  const {createMarketEngine} = await load("stream/market-engine.mjs");
  const {newRegions} = await load("stream/regions.mjs");
  const {newInverse} = await load("stream/inverse.mjs");
  const {newLedger} = await load("stream/ledger-core.mjs");
  const {PLAYER, PAGE_SIZE} = await load("worker/leaderboard-page.mjs");

  const start = Date.parse("2027-01-31T23:59:00+08:00");
  const rounds = [
    {AP:159, US:159},
    {AP:null, US:160},
    {AP:159, US:160},
    {AP:160, US:160}
  ];
  let i = 0;
  const clock = () => start + i * 60_000;
  // 走 PR 真正的分頁搜尋、區域合成、月結及結算流程。只有上游回應是合成的。
  const provider = async ({region,page}) => {
    const seasonId = rounds[i][region];
    if (!seasonId || page > 3) return {ok:false, status:503, data:{region}};
    const target = region === "AP" ? 27 : 2;
    const rows = Array.from({length:PAGE_SIZE}, (_,index)=>{
      const rank = (page-1)*PAGE_SIZE + index + 1;
      return {rank,accountid:rank===target?PLAYER:"dummy"+rank};
    });
    return {ok:true,status:200,data:{region,seasonId,rows,totalPages:3,totalSize:3*PAGE_SIZE,
      observedAt:clock(),isFallback:false}};
  };
  const config = {broadcasterId:"111",rewardUnits:{dummy:100},rewardProducts:{dummy:"long"}};
  const ledger = {...newLedger(),...config};
  const engine = createMarketEngine({
    initial:{ledger,inverseState:newInverse(),regions:newRegions()},
    store:{isHealthy:()=>true,commitMarket(){}}, worker:provider, clock
  });
  engine.setConfig(config);
  const actual = [];
  for (;i<rounds.length;i++) {
    await engine.poll();
    // AP 離線時只送一筆虛構兌換，檢查會不會錯用尚未確認的新季行情。
    if (i===1) engine.recordEvent({redemptionId:"offline",status:"FULFILLED",
      broadcaster:{id:"111"},reward:{id:"dummy"},user:{id:"222"},fulfilledEventAt:clock()});
    const {q,regions,inverseState,ledger:book} = engine.getSnapshot();
    const grant = book.events["r:offline"];
    const closes = inverseState.continuity?.closes ?? [];
    const result = {
      season:q?.season, basket:regions.basket?.members.join("+"), fallback:q?.isFallback,
      closes:closes.length, claim:grant?.state??"-", referenceSeason:grant?.reference?.season??null
    };
    console.log("第"+(i+1)+"輪", "AP="+(rounds[i].AP??"503"), "US="+rounds[i].US, JSON.stringify(result));
    actual.push(result);
  }
  if (fetchCalls) throw Error("程式曾嘗試使用外部連線，已攔截");
  if (actual[0].basket!=="AP+US" || actual[0].season!==159 || actual[0].fallback!==false) {
    throw Error("未成功建立 AP+US 第 159 季的測試行情");
  }
  const waiting = {season:159,basket:"AP+US",fallback:true,closes:0,claim:"awaiting_quote",referenceSeason:null};
  const confirmed = {season:160,basket:"AP+US",fallback:false,closes:1,claim:"granted",referenceSeason:160};
  const expected = [waiting,waiting,confirmed];
  for (const [j,want] of expected.entries()) {
    if (!isDeepStrictEqual(actual[j+1],want)) {
      console.error("第"+(j+2)+"輪預期",JSON.stringify(want));
      process.exitCode = 1;
    }
  }
  console.log("外部 fetch 呼叫次數",fetchCalls);
  if (process.exitCode===1) console.error("FAIL  AP 未確認換季前應保留舊季、暫停報價認列，確認後才可結算。");
  else console.log("PASS  AP 確認後才結算新季，待認列事件已完成。");
}

run(process.argv[2]).catch(error=>{console.error(error.message); process.exitCode=2});
