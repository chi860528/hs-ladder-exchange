// Historical DOM/source fixtures run the real asset routes, then reconstruct
// the ordered classic scripts/styles in memory. Production never inlines them.
import worker from "../worker/node-worker.mjs";
export default {async fetch(request){
 const r=await worker.fetch(request);
 if(!r.ok||!r.headers.get("content-type")?.startsWith("text/html"))return r;
 let html=await r.text();
 const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)];
 if(scripts.length){
  const parts=[];
  for(const [,src] of scripts){const asset=await worker.fetch(new Request(new URL(src,request.url)));if(!asset.ok)throw Error("Missing script "+src);parts.push(await asset.text())}
  html=html.replace(scripts[0][0],()=>"<script>"+parts.join("\n")+"</script>");
  for(const [tag] of scripts.slice(1))html=html.replace(tag,"");
 }
 for(const [tag,href] of [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)]){
  const asset=await worker.fetch(new Request(new URL(href,request.url)));if(!asset.ok)throw Error("Missing style "+href);
  const css=await asset.text();html=html.replace(tag,()=>"<style>"+css+"</style>");
 }
 return new Response(html,{status:r.status,headers:r.headers});
}};
