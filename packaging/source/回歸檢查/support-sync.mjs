// Run only synthetic events and an in-memory D1 adapter. Never log real reward or user IDs.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {createSocketManager} from '../正式串接/stream/twitch-socket.mjs';
import {supportAudit,supportSummary,productSupportRewards,PRODUCT_SUPPORT_TITLES,newProductSupportLedger,recordSupport} from '../正式串接/stream/support-ledger.mjs';
import {createGlobalSupportPublisher} from '../正式串接/stream/global-stock-sync.mjs';
import {renderSupportAdmin} from '../正式串接/stream/support-admin.mjs';
import {newGapLog} from '../正式串接/stream/gap-log.mjs';
import {supportRoute,publishSupport} from '../開發備份/全球行情/worker/support-publish.mjs';

globalThis.fetch=()=>{throw Error('offline only')};
const names=Object.keys(PRODUCT_SUPPORT_TITLES),time=Date.parse('2027-01-02T01:00:00+08:00');
let now=time,socket,ledger,received=0;
const oldNow=Date.now;
Date.now=()=>now;
const broadcaster='123456',user='555555555',key='K'.repeat(43);
const rewards=names.map((k,i)=>({title:PRODUCT_SUPPORT_TITLES[k],id:'abcdef'[i].repeat(36),is_enabled:true,is_in_stock:true,is_paused:false,is_user_input_required:false,cost:1500,broadcaster_id:broadcaster}));
const map=productSupportRewards(rewards),ids=Object.values(map);
ledger=newProductSupportLedger(broadcaster,map,time-2000);
const cfg={broadcasterId:broadcaster,rewardUnits:{},supportRewardIds:ids};
const subscriptions=[];
let gap=false,errors=[];
const manager=createSocketManager({config:()=>cfg,open(){socket={close(){}};return socket},setTimer:()=>1,clearTimer:()=>{},
 subscribe:async request=>{
  const sub={...request,status:'enabled',id:'test-subscription-'+subscriptions.length};subscriptions.push(sub);return sub;
 },onGap:msg=>{gap=true;errors.push(msg)},onStatus:()=>{},onEvent:data=>{
  const r=recordSupport(ledger,data,now);ledger=r.ledger;if(r.result==='counted')received++;
 }});
const emit=(type,payload,meta={})=>socket.onmessage({data:JSON.stringify({metadata:{message_type:type,message_timestamp:new Date(now).toISOString(),...meta},payload})});
const audit=()=>supportAudit(ledger,rewards,time,manager.evidence(now),now);
const summary=()=>{const a=audit(),monitoring=names.filter(k=>a.paired.includes(k)&&a.add.includes(k)&&a.update.includes(k));return {...supportSummary({...ledger,monitoring},now),audit:a}};
const db=new DatabaseSync(':memory:'),env={STOCK_PUBLISH_HASH:createHash('sha256').update(key).digest('hex'),DB:{prepare(sql){let args=[];return {bind(...v){args=v;return this},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null}}}}};
let tamper=false;
const get=async()=>(await supportRoute(env,now)).json();
const fetcher=async(url,opts)=>{
 const p=new URL(url).pathname;
 if(p==='/api/support-publish'){
  assert.equal(opts.method,'POST');
  for(const privateItem of [...ids,user,broadcaster,key,'redemption-','test-subscription-'])assert.ok(!opts.body.includes(privateItem));
  return publishSupport(new Request(url,opts),env,now);
 }
 assert.equal(p,'/api/support');assert.equal(opts.method,'GET');assert.equal(opts.headers,undefined);assert.equal(opts.credentials,'omit');
 const payload=await get();
 if(tamper)payload.support.audit.counted.TW10++;
 return Response.json(payload);
};
const publish=createGlobalSupportPublisher({getKey:()=>key,getLegacyKey:()=>'',makeSupport:summary,clock:()=>now,fetcher});
try{
 assert.deepEqual(await get(),{support:null,status:'not_received'});
 manager.start();
 await emit('session_welcome',{session:{id:'mock',keepalive_timeout_seconds:15}});
 assert.equal(gap,false,errors.join('/'));assert.equal(subscriptions.length,12);
 assert.deepEqual(audit().paired,names);assert.deepEqual(audit().add,names);assert.deepEqual(audit().update,names);
 assert.deepEqual(audit().redeemable,names);
 assert.ok((await publish()).verified);assert.deepEqual((await get()).verified,[]);
 const list=structuredClone(rewards);list[1].is_paused=true;list[2].id='1'.repeat(36);list[3].cost=1;
 const partial=supportAudit(ledger,list,time,manager.evidence(now),now);
 assert.equal(partial.paired.length,5);assert.equal(partial.redeemable.length,3);
 const stale=supportAudit(ledger,rewards,time-120001,manager.evidence(now),now);
 assert.deepEqual(stale.paired,[]);
 for(let i=0;i<6;i++){
  now+=300;
  const event={id:'redemption-'+i,broadcaster_user_id:broadcaster,broadcaster_user_login:'linheng0310',user_id:user,status:'unfulfilled',reward:{id:ids[i]},redeemed_at:new Date(now).toISOString()};
  const notify=subscription=>emit('notification',{subscription,event},{subscription_type:subscription.type});
  await notify(subscriptions[2*i]);assert.equal(received,i);
  now+=100;event.status='fulfilled';await notify(subscriptions[2*i+1]);
  await notify(subscriptions[2*i+1]);assert.equal(received,i+1);
  assert.ok((await publish()).verified);
  const sent=await get();
  assert.deepEqual(sent.verified,names.slice(0,i+1));
  assert.equal(sent.support.audit.counted[names[i]],1);
 }
 const html=renderSupportAdmin({key:'fixture',ledger,rewards,gapLog:newGapLog(),audit:audit(),connection:'測試',monitoring:true,monitoringIds:ids});
 assert.match(html,/監聽 6 \/ 6/);assert.match(html,/歷來計票/);
 assert.ok(!html.includes(user)&&!html.includes('redemption-'));
 now+=100;tamper=true;assert.equal((await publish()).verified,false);tamper=false;
 now+=18000;assert.deepEqual(manager.evidence(now).add,[]);
 socket.onclose();assert.equal(gap,true);
 assert.deepEqual(audit().update,[]);assert.equal((await publish()).verified,true);
 assert.deepEqual((await get()).verified,[]);
 assert.equal(Object.keys(ledger.events).length,6);
 console.log('PASS 離線合成事件核對，六檔各一筆去重，12 項訂閱、缺件、斷線、隱私與雲端回讀均符合預期。正式頻道仍需實測。');
}finally{Date.now=oldNow;manager.stop();db.close()}
