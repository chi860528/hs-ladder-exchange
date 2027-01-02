// Bind once, before opening ledgers, and retain the very same socket during startup.
import http from 'node:http';
import {once} from 'node:events';
const waiting=(_req,res)=>{res.writeHead(503,{'cache-control':'no-store'});res.end('Starting')};
const server=http.createServer(waiting);
export async function reserve(){
  if(server.listening)return server;
  try{
    server.listen({host:'127.0.0.1',port:8789,exclusive:true});
    await once(server,'listening');
    return server;
  }catch(e){
    throw new Error(e.code==='EADDRINUSE'?'8789 已被使用。請確認舊版已關閉，避免兩版同時執行。':'本機啟動失敗，請確認 8789 可使用。');
  }
}
export function ready(handler){
  server.off('request',waiting);
  server.on('request',handler);
}
