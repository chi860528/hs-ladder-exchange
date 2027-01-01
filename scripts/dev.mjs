import http from "node:http";
import worker from "../worker/node-worker.mjs";
const portArg=process.argv.indexOf("--port");const hostArg=process.argv.indexOf("--host");const port=Number(portArg>=0?process.argv[portArg+1]:process.env.PORT||4173);const host=hostArg>=0?process.argv[hostArg+1]:"127.0.0.1";
http.createServer(async(req,res)=>{
 try {const request=new Request("http://localhost:"+port+req.url,{method:req.method});const out=await worker.fetch(request);res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));}
 catch(e){res.writeHead(500,{"content-type":"text/plain"});res.end("Preview error");}
}).listen(port,host,()=>console.log("Preview listening on "+port));
