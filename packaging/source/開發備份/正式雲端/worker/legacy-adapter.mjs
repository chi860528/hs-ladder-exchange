// This adapter alone can invoke the original transfer gate and signed mirror.
const LEGACY_ORIGIN='https://nagi-market-live.bloomycocoa1024.chatgpt.site';
const HOLDER_REDIRECT=LEGACY_ORIGIN+'/holders';
export default {
 async fetch(req,env,ctx){
  const original=new URL(req.url).origin===LEGACY_ORIGIN;
  if(env.HS_HANDOFF_ADMIN_SHA256||original){
   const gate=await beforeLedgerRequest(req,env);
   if(gate)return gate;
  }
  const bindings=original?{...env,NATIVE_MARKET:true}:env;
  return handleTradingRequest(req,bindings,response=>mirrorBooks(bindings,ctx,req,response));
 }
};
