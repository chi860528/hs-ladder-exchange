// Node-only adapter for the same Worker routes and static asset binding.
import {readFile} from "node:fs/promises";
import worker from "./index.js";
const types={html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",js:"text/javascript; charset=utf-8",png:"image/png"};
const ASSETS={async fetch(request){
 const path=new URL(request.url).pathname;
 if(!/^\/[A-Za-z0-9/_-]+\.(html|css|js|png)$/.test(path))return new Response(null,{status:404});
 try{
  const body=await readFile(new URL("../public"+path,import.meta.url));
  return new Response(body,{headers:{"content-type":types[path.split(".").at(-1)]}});
 }catch(e){if(e.code==="ENOENT"||e.code==="EISDIR")return new Response(null,{status:404});throw e}
}};
export default {fetch:request=>worker.fetch(request,{ASSETS})};
