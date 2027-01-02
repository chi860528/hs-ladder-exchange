import {kinds,WS,subscription,eventData,reconnectURL,selectedRewards,subscriptionKey} from "./twitch-events.mjs";
// Keep the original Twitch connection active during the documented handoff.
// All actual recognition remains in the caller's idempotent ledger.
export function createSocketManager({open=url=>new WebSocket(url),subscribe,onEvent,onStatus,onGap,config,canRetry=()=>true,setTimer=setTimeout,clearTimer=clearTimeout}){
 let active=null,candidate=null,retry=null,handoff=null,gap=false,generation=0;
 // A Twitch reconnect URL has a bounded handoff window. Retry replacement
 // without tearing down a still-valid original subscription.
 const handoffWindow=30_000,handoffRetryMs=1000;
 const current=c=>c===active||c===candidate;
 function close(c){if(!c)return;clearTimer(c.timer);c.timer=null;try{c.socket.close()}catch{}}
 function clearHandoff(){if(handoff)clearTimer(handoff.timer);handoff=null}
 function stop(){generation++;clearTimer(retry);retry=null;clearHandoff();const a=active,b=candidate;active=candidate=null;close(a);close(b)}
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
 function retryHandoff(old,reason){
  if(active!==old||!old?.ready){failed(reason);return}
  const h=handoff;
  const replacement=candidate;candidate=null;close(replacement);
  if(!h||h.old!==old)return;
  clearTimer(h.timer);h.timer=null;
  if(!canRetry())return stop();
  if(Date.now()+handoffRetryMs>=h.deadline||h.attempts>=3){
   clearHandoff();onStatus("Twitch 交接未完成，原監聽仍有效，等待服務通知");return;
  }
  onStatus("Twitch 交接重試中，原監聽持續接收兌換");
  const scheduled=generation;
  h.timer=setTimer(()=>{
   if(generation!==scheduled||handoff!==h||active!==old||candidate)return;
   if(!canRetry())return stop();
   if(Date.now()>=h.deadline){clearHandoff();return}
   create(h.url,old);
  },handoffRetryMs);
 }
 function connectionFailed(c,reason,reconnect=true){
  if(c===candidate&&active?.ready&&c.old===active){retryHandoff(active,reason);return}
  if(c===active)failed(reason,reconnect);
 }
 function create(url,old){
  if(old&&handoff?.old===old){handoff.attempts++}
  let socket;try{socket=open(url)}catch{
   if(old)retryHandoff(old,"WebSocket 交接失敗");
   else failed("WebSocket 連接失敗，等待重試");
   return;
  }
  const c={socket,old,subs:old?new Map(old.subs):new Map(),ready:false,welcome:false,timer:null,timeout:10000,queued:[]};
  if(old)candidate=c;else active=c;
  const heartbeat=()=>{clearTimer(c.timer);c.timer=setTimer(()=>{if(current(c))connectionFailed(c,"Twitch 訊號逾時，重連中（可能漏接）")},c.timeout+2000)};
  heartbeat();
  function notify(m){
   const data=eventData(m,config(),c.subs);
   if(!data)return false;
   onEvent(data);
   return true;
  }
  // An EventSub notification can arrive before its own Helix response.
  // Release only matching notifications as each subscription is confirmed.
  function drainConfirmed(){c.queued=c.queued.filter(m=>!notify(m))}
  socket.onmessage=async ev=>{if(!current(c))return;try{
   const m=JSON.parse(typeof ev.data==="string"?ev.data:await ev.data.text()),t=m.metadata?.message_type;if(!current(c))return;if(!canRetry())return stop();c.signalAt=Date.now();heartbeat();
   if(t==="session_welcome"){
    if(c.welcome)throw Error("duplicate welcome");
    const s=m.payload?.session;if(!s?.id||!Number.isFinite(s.keepalive_timeout_seconds)||s.keepalive_timeout_seconds<1)throw Error("bad welcome");
    c.connectedAt=c.old?.connectedAt??c.signalAt;c.welcome=true;c.timeout=s.keepalive_timeout_seconds*1000;heartbeat();
    if(c.old){
      // Handoff subscriptions transfer with the session. Only now retire old socket.
      if(candidate!==c)throw Error("unexpected candidate");
      const previous=active;active=c;candidate=null;c.ready=true;clearHandoff();close(previous);monitoring();
    }else{
      const cfg=config();for(const reward of selectedRewards(cfg))for(const kind of kinds){const a=await subscribe(subscription(kind,cfg.broadcasterId,reward,s.id));if(!current(c))return;if(!canRetry())return stop();
       if(!a?.id||[...c.subs.values()].includes(a.id)||a.version!=="1"||a.transport?.method!=="websocket"||a.transport?.session_id!==s.id||a.type!==kind||a.condition?.reward_id!==reward||a.condition?.broadcaster_user_id!==cfg.broadcasterId||a.status!=="enabled")throw Error("subscription rejected");c.subs.set(subscriptionKey(cfg,kind,reward),a.id);
       drainConfirmed();
      }
      c.ready=true;c.queued=[];monitoring()
    }return;
   }
   if(t==="session_reconnect"){
    if(c!==active||!c.ready||candidate||handoff)return;
    const next=reconnectURL(m.payload?.session?.reconnect_url);if(!next)throw Error("invalid reconnect");
    handoff={old:c,url:next,deadline:Date.now()+handoffWindow,attempts:0,timer:null};
    onStatus("Twitch 服務交接中，持續接收兌換");create(next,c);return;
   }
   if(t==="revocation"){connectionFailed(c,"Twitch 已撤銷訂閱，請重新授權",false);return}
   if(t==="notification"&&c===active){
     if(c.welcome&&!notify(m)&&!c.ready){if(c.queued.length>=500)throw Error("notification queue full");c.queued.push(m)}
   }
  }catch{if(current(c))connectionFailed(c,"Twitch 事件或訂閱異常，重連中（可能漏接）")}};
  socket.onerror=()=>{if(current(c))connectionFailed(c,"Twitch 連線異常，重試中（可能漏接）")};
  socket.onclose=()=>{if(current(c))connectionFailed(c,"Twitch 已斷線，重連中（可能漏接）")};
 }
 // Only confirmed subscriptions on the current, non-expired connection.
 // A planned WebSocket handoff inherits existing subscriptions and observation start.
 function evidence(now=Date.now()){
  const c=active,cfg=config(),empty={add:[],update:[],connectedAt:null,signalAt:null};
  if(!cfg||!c?.welcome||!c.signalAt||now<c.signalAt||now-c.signalAt>c.timeout+2000)return empty;
  const ids=selectedRewards(cfg);
  const confirmed=kind=>ids.filter(id=>c.subs.has(subscriptionKey(cfg,kind,id)));
  return {add:confirmed(kinds[0]),update:confirmed(kinds[1]),connectedAt:c.connectedAt,signalAt:c.signalAt};
 }
 return {start,stop,evidence};
}
