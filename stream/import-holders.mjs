import {existsSync,readdirSync,readFileSync,writeFileSync,mkdirSync,copyFileSync,renameSync,statSync} from "node:fs";
import {resolve,basename} from "node:path";
import {createInterface} from "node:readline/promises";
import {createConnection} from "node:net";
import {dataDir} from "./data-dir.mjs";
import {mergeLedgers,totals} from "./migration.mjs";
const rl=createInterface({input:process.stdin,output:process.stdout});
const target=dataDir();
const portFree=()=>new Promise(resolve=>{const s=createConnection(8789,"127.0.0.1");s.on("connect",()=>{s.destroy();resolve(false)});s.on("error",()=>resolve(true));s.setTimeout(1500,()=>{s.destroy();resolve(false)})});
const files=d=>existsSync(d)&&statSync(d).isDirectory()?readdirSync(d).filter(x=>/^twitch-\d+-multi\.json$/.test(x)).map(f=>resolve(d,f)):[];
const read=f=>JSON.parse(readFileSync(f,"utf8"));
try{
 if(!await portFree())throw Error("請先暫停認購並關閉所有舊版/新版 CMD，再執行匯入。");
 console.log("皓賢股東安全合併工具｜原始檔不會修改。請勿上傳任何股東資料。");
 const paths=[target],sourceFiles=files(target);
 for(;;){
  const raw=(await rl.question("貼上舊版解壓縮資料夾完整路徑（v5、v6、v4 可分別輸入；輸入完畢 Enter）： ")).trim().replace(/^"|"$/g,"");
  if(!raw)break;
  const p=resolve(raw),d=basename(p)===".nagi-local"?p:resolve(p,".nagi-local");
  const found=files(d);
  if(!found.length){console.log("未找到 twitch-…-multi.json，請確認是實際運作過的版本資料夾。");continue}
  if(paths.includes(d)){console.log("已選過這個資料夾。");continue}
  paths.push(d);sourceFiles.push(...found);console.log("找到 "+found.length+" 份股東檔。");
 }
 if(paths.length<2)throw Error("沒有選取任何舊版股東資料，不做寫入。");
 const out=mergeLedgers(sourceFiles.map(read));if(!out)throw Error("沒有可合併資料。");
 const dest=resolve(target,"twitch-"+out.broadcasterId+"-multi.json"),before=existsSync(dest)?totals(read(dest)):totals(null);
 console.log("匯入前："+JSON.stringify(before)+"\n合併後："+JSON.stringify(totals(out)));
 console.log("holders=股東人數；long=皓賢股；inverse=反1；events=全部兌換紀錄。重複 ID 只保留一次。");
 if((await rl.question("確認數量無誤才輸入 YES 寫入（其他輸入取消）： ")).trim()!=="YES")throw Error("已取消，不修改任何資料。");
 if(!await portFree())throw Error("程式已啟動，請關閉後重新匯入。");
 mkdirSync(target,{recursive:true});
 const backup=resolve(target,"backup-"+Date.now());mkdirSync(backup);
 if(existsSync(dest))copyFileSync(dest,resolve(backup,basename(dest)));
 const inv="nagi-inverse-quotes-v1.json",invTarget=resolve(target,inv);
 const history=paths.filter(p=>p!==target).map(p=>resolve(p,inv)).filter(f=>existsSync(f)).map(f=>({f,d:read(f)})).filter(x=>x.d.version===1&&Array.isArray(x.d.points)).sort((a,b)=>(b.d.series?.lastAt||0)-(a.d.series?.lastAt||0))[0];
 // Preserve reverse series on upgrade; never replace an existing v7 quote history.
 if(!existsSync(invTarget)&&history)copyFileSync(history.f,invTarget);
 writeFileSync(dest+".tmp",JSON.stringify(out,null,2),{mode:0o600});renameSync(dest+".tmp",dest);
 console.log("成功：舊股東已合併。原檔保留。新資料位置："+target+"\n請啟動 v7 並確認總數，再解除獎勵暫停。");
}catch(e){console.error(e.message);process.exitCode=1}finally{rl.close()}
