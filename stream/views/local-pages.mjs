import {readFileSync} from "node:fs";

// Local OBS/quotes pages retain their single inline script and existing CSP. The
// browser and the public Worker use the same canonical chart source files.
const chartScripts=["inverse-reference","calendar-chart","history-chart","session-chart","market-view"];
const read=(url)=>readFileSync(new URL(url,import.meta.url),"utf8");
function replaceOnce(text,marker,replacement){
 if(text.split(marker).length!==2)throw Error("Expected exactly one "+marker);
 return text.replace(marker,()=>replacement);
}
export function renderQuotesPage(){
 let html=read("../quotes.html");
 for(const name of chartScripts){
  const source=read("../../public/scripts/"+name+".js").trim();
  if(/<\/script/i.test(source))throw Error("Unsafe inline chart source: "+name);
  html=replaceOnce(html,"/* @include "+name+" */",source);
 }
 if(html.includes("/* @include "))throw Error("Unknown chart include");
 return html;
}
export function renderOverlayPage({mode="site-demo",overlay=false}={}){
 if(!["site-demo","local-demo","local-live"].includes(mode)||typeof overlay!=="boolean")throw Error("Invalid overlay mode");
 // Public demo has its own simpler layout and data contract; preserve the
 // local holder view (including NAV, units and inverse instrument selection).
 return replaceOnce(replaceOnce(read("../overlay.html"),'const MODE="site-demo";','const MODE="'+mode+'";'),'const OVERLAY=false;','const OVERLAY='+String(overlay)+';');
}
export function readLocalPage(file){
 switch(file){
  case "quotes.html":return renderQuotesPage();
  case "overlay.html":return renderOverlayPage();
  case "ticker.html":return read("../ticker.html");
  case "trend.html":return read("../trend.html");
  default:throw Error("Unknown local page: "+file);
 }
}
