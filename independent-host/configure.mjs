import {writeFileSync} from "node:fs";
const [origin,id,name="hs-ladder-exchange"]=process.argv.slice(2);
let u;
try{u=new URL(origin)}catch{}
if(!u||u.protocol!=="https:"||u.origin!==origin||u.port||!u.hostname.endsWith(".workers.dev")||!u.hostname.startsWith(name+".")||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(name)||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(id||"")){console.error("Usage: node configure.mjs https://hs-ladder-exchange.YOUR-SUBDOMAIN.workers.dev D1-DATABASE-ID [worker-name]");process.exit(1)}
writeFileSync("wrangler.jsonc",JSON.stringify({name,main:"dist/index.mjs",compatibility_date:"2026-12-01",workers_dev:true,preview_urls:false,vars:{PUBLIC_ORIGIN:origin},d1_databases:[{binding:"DB",database_name:"hs-ladder-exchange",database_id:id,migrations_dir:"drizzle"}]},null,2)+"\n");
console.log("Configured",origin,"(no credentials in wrangler.jsonc)");
