import {kinds,WS,subscription,eventData,reconnectURL,selectedRewards,subscriptionKey} from "./twitch-events.mjs";
// Keep the original Twitch connection active during the documented handoff.
// All actual recognition remains in the caller's idempotent ledger.
export function createSocketManager({open=url=>new WebSocket(url),subscribe,onEvent,onStatus,onGap,config,canRetry=()=>true,setTimer=setTimeout,clearTimer=clearTimeout}){
 let active=null,candidate=null,retry=null,gap=false,generation=0;
 const current=c=>c===active||c===candidate;
 function close(c){if(!c)return;clearTimer(c.timer);c.timer=null;try{c.socket.close()}catch{}}
 function stop(){generation++;clearTimer(retry);retry=null;const a=active,b=candidate;active=candidate=null;close(a);close(b)}
 function failed(reason,reconnect=true){
  gap=true;stop();
  const scheduled=generation;
  onGap(reason);onStatus(reason);
  // An already queued callback may still run after stop() or a new start().
  if(reconnect&&scheduled===generation&&canRetry())retry=setTimer(()=>{
   if(scheduled===generation)start(false);
  },7000);
 }
 function monitoring(){onStatus("西陵珩 · Twitch 官方監聽中（"+selectedRewards(config()).length+" 種獎勵）"+(gap?"（曾斷線，缺口需核對）":""))}
 function start(reset=true){stop();if(!canRetry())return;if(reset)gap=false;onStatus("正在訂閱 Twitch 兌換事件…");create(WS,null)}
 function create(url,old){
  let socket;try{socket=open(url)}catch{failed("WebSocket 連接失敗，等待重試");return}
  const c={socket,old,subs:old?new Map(old.subs):new Map(),ready:false,welcome:false,timer:null,timeout:10000,queued:[]};
  if(old)candidate=c;else active=c;
  const heartbeat=()=>{clearTimer(c.timer);c.timer=setTimer(()=>{if(current(c))failed("Twitch 訊號逾時，重連中（可能漏接）")},c.timeout+2000)};
  heartbeat();
  function notify(m){const data=eventData(m,config(),c.subs);if(data)onEvent(data)}
  socket.onmessage=async ev=>{if(!current(c))return;try{
   const m=JSON.parse(typeof ev.data==="string"?ev.data:await ev.data.text()),t=m.metadata?.message_type;if(!current(c))return;if(!canRetry())return stop();heartbeat();
   if(t==="session_welcome"){
    if(c.welcome)throw Error("duplicate welcome");
    const s=m.payload?.session;if(!s?.id||!Number.isFinite(s.keepalive_timeout_seconds)||s.keepalive_timeout_seconds<1)throw Error("bad welcome");
    c.welcome=true;c.timeout=s.keepalive_timeout_seconds*1000;heartbeat();
    if(c.old){
      // Handoff subscriptions transfer with the session. Only now retire old socket.
      if(candidate!==c)throw Error("unexpected candidate");
      const previous=active;active=c;candidate=null;c.ready=true;close(previous);monitoring();
    }else{
      const cfg=config();for(const reward of selectedRewards(cfg))for(const kind of kinds){const a=await subscribe(subscription(kind,cfg.broadcasterId,reward,s.id));if(!current(c))return;if(!canRetry())return stop();
       if(!a?.id||a.type!==kind||a.condition?.reward_id!==reward||a.condition?.broadcaster_user_id!==cfg.broadcasterId||a.status!=="enabled")throw Error("subscription rejected");c.subs.set(subscriptionKey(cfg,kind,reward),a.id)}
      c.ready=true;for(const event of c.queued)notify(event);c.queued=[];monitoring()
    }return;
   }
   if(t==="session_reconnect"){
    if(c!==active||!c.ready||candidate)return;
    const next=reconnectURL(m.payload?.session?.reconnect_url);if(!next)throw Error("invalid reconnect");
    onStatus("Twitch 服務交接中，持續接收兌換");create(next,c);return;
   }
   if(t==="revocation"){failed("Twitch 已撤銷訂閱，請重新授權",false);return}
   if(t==="notification"&&c===active){
     if(c.ready)notify(m);
     else if(c.welcome){if(c.queued.length>=500)throw Error("notification queue full");c.queued.push(m)}
   }
  }catch{if(current(c))failed("Twitch 事件或訂閱異常，重連中（可能漏接）")}};
  socket.onerror=()=>{if(current(c))failed("Twitch 連線異常，重試中（可能漏接）")};
  socket.onclose=()=>{if(current(c))failed("Twitch 已斷線，重連中（可能漏接）")};
 }
 return {start,stop};
}
