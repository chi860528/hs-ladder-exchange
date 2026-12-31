import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
mkdirSync("dist",{recursive:true});
const rd=p=>readFileSync(p,"utf8");
writeFileSync("dist/index.mjs","const PAGE="+JSON.stringify(rd("worker/page.html"))+";\nconst HOLDERS_PAGE="+JSON.stringify(rd("worker/holders.html"))+";\n"+["holders","feed","handler"].map(x=>rd("worker/"+x+".mjs")).join("\n"));
