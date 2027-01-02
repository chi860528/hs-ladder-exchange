// No handoff or outgoing mirror in the native ledger runtime.
const HOLDER_REDIRECT='https://hs-global-indices.chi860528.workers.dev/holders';
export default {
 async fetch(req,env){
  return handleTradingRequest(req,{...env,NATIVE_MARKET:true});
 }
};
