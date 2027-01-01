import {existsSync,readdirSync,readFileSync,mkdirSync,lstatSync} from "node:fs";
import {resolve,basename} from "node:path";
import {createInterface} from "node:readline/promises";
import {createServer} from "node:net";
import {once} from "node:events";
import {dataDir} from "./data-dir.mjs";
import {mergeLedgers,totals} from "./migration.mjs";
import {assertPreviewDirectory} from "./store.mjs";
import {createMarketTransaction,atomicWrite} from "./market-transaction.mjs";

const target=dataDir(),inverse="nagi-inverse-quotes-v1.json";
const lock=createServer(socket=>socket.destroy());
const rl=createInterface({input:process.stdin,output:process.stdout});
function requireReady(dir){
 // An import is never a recovery tool. Leave pending intent and partial
 // files intact until the matching host has recovered its own data.
 if(!createMarketTransaction(dir).isHealthy())throw Error("待復原的行情交易日誌。請先用原版本啟動完成復原，再停止程式並重新匯入。");
 assertPreviewDirectory(dir);
}
function files(dir){
 requireReady(dir);
 if(!existsSync(dir))return [];
 return readdirSync(dir).filter(n=>/^twitch-\d+-multi\.json$/.test(n)).sort().map(n=>resolve(dir,n));
}
function read(path){
 const info=lstatSync(path);
 if(!info.isFile()||info.nlink!==1)throw Error("請核對來源資料，僅接受一般檔案。");
 return readFileSync(path,"utf8");
}
function snapshot(paths){
 return paths.map(dir=>{
  const ledgers=files(dir).map(path=>({path,text:read(path)}));
  const inv=resolve(dir,inverse);
  const history=existsSync(inv)?read(inv):null;
  return {ledgers,history};
 });
}
try{
 // Retain exclusive ownership throughout both prompts and the final write.
 lock.listen({host:"127.0.0.1",port:8789,exclusive:true});
 await once(lock,"listening");
 console.log("皓賢股東安全合併工具｜原始檔不會修改。請勿上傳任何股東資料。");
 const paths=[target];requireReady(target);
 for(;;){
  const raw=(await rl.question("貼上舊版解壓縮資料夾完整路徑（v5、v6、v4 可分別輸入；輸入完畢 Enter）： ")).trim().replace(/^"|"$/g,"");
  if(!raw)break;
  const p=resolve(raw),d=basename(p)===".nagi-local"?p:resolve(p,".nagi-local");
  const found=files(d);
  if(!found.length){console.log("未找到 twitch-…-multi.json，請確認是實際運作過的版本資料夾。");continue}
  if(paths.includes(d)){console.log("已選過這個資料夾。");continue}
  paths.push(d);console.log("找到 "+found.length+" 份股東檔。");
 }
 if(paths.length<2)throw Error("沒有選取任何舊版股東資料，不做寫入。");
 const original=snapshot(paths);
 const out=mergeLedgers(original.flatMap(x=>x.ledgers.map(({text})=>JSON.parse(text))));
 if(!out)throw Error("沒有可合併資料。");
 const name="twitch-"+out.broadcasterId+"-multi.json",dest=resolve(target,name);
 if(original[0].ledgers.some(x=>x.path!==dest))throw Error("目標頻道與名冊不符，停止匯入。");
 const existing=original[0].ledgers[0],before=totals(existing?JSON.parse(existing.text):null);
 const images=[{name,text:JSON.stringify(out,null,2)}];
 // Preserve an existing reverse history, even if the old snapshot is newer.
 if(original[0].history===null){
  const history=original.slice(1).filter(x=>x.history!==null).map(x=>({text:x.history,data:JSON.parse(x.history)}))
   .filter(x=>x.data.version===1&&Array.isArray(x.data.points))
   .sort((a,b)=>(b.data.series?.lastAt||0)-(a.data.series?.lastAt||0))[0];
  if(history)images.push({name:inverse,text:history.text});
 }
 console.log("匯入前："+JSON.stringify(before)+"\n合併後："+JSON.stringify(totals(out)));
 console.log("holders=股東人數，long=皓賢股，inverse=反1，events=全部兌換紀錄。重複 ID 只保留一次。");
 if((await rl.question("確認數量無誤才輸入 YES 寫入（其他輸入取消）： ")).trim()!=="YES")throw Error("已取消，不修改任何資料。");
 if(JSON.stringify(snapshot(paths))!==JSON.stringify(original))throw Error("確認期間名冊或行情已改變，請重新核對。");
 mkdirSync(target,{recursive:true});
 if(existing){
  const backup=resolve(target,"backup-"+Date.now());mkdirSync(backup,{mode:0o700});
  const path=resolve(backup,name);
  atomicWrite(path,existing.text);
  if(read(path)!==existing.text)throw Error("備份校驗失敗，停止匯入。");
 }
 createMarketTransaction(target).commit(images);
 console.log("已合併舊股東名冊。請啟動本版並確認總數，再解除獎勵暫停。");
}catch(e){console.error(e.code==="EADDRINUSE"?"請先停止執行中的主播程式，再匯入。":e.message);process.exitCode=1}
finally{rl.close();if(lock.listening)lock.close()}
