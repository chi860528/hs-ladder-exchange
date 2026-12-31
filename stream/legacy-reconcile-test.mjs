import {reconcile} from './legacy-reconcile.mjs';
import assert from 'node:assert/strict';
const q={price:100,season:158,observedAt:1,seriesId:'test'};
const legacy={version:1,broadcasterId:'1',rewardUnits:{a:100,b:50},rewardProducts:{a:'long',b:'inverse'},events:{
 'r:a':{uid:'90001',alias:'測試甲',rewardId:'a',units:100,instrument:'long',state:'granted',seenAt:1,reference:q},
 'r:b':{uid:'90001',alias:'測試甲',rewardId:'b',units:50,instrument:'inverse',state:'granted',seenAt:1,reference:q},
 'r:c':{uid:'90002',alias:'測試乙',rewardId:'a',units:100,instrument:'long',state:'pending',seenAt:1},
 'r:d':{uid:'90002',alias:'測試乙',rewardId:'b',units:50,instrument:'inverse',state:'canceled',seenAt:1}}};
const before=JSON.stringify(legacy);const r=reconcile(legacy);assert.equal(r.total.reference,15000);assert.equal(r.total.pending,100);assert.equal(r.total.canceled,50);assert.equal(r.holders,1);assert.equal(JSON.stringify(legacy),before);
const closing={id:'c:abcdefghijklmno1',uid:'90001',from:'long',units:30,at:3,afterSwitchCount:0,sourceQuote:{...q,price:120},realizedPoints:600,consumed:[{lotId:'r:a',units:30,reference:q}]};
const x=reconcile({...legacy,closes:[closing]});assert.equal(x.total.NAGI,70);assert.equal(x.total.NAGIR,50);assert.equal(x.total.reference,12000);
console.log('PASS read-only legacy reconciliation: 50/100 tier, pending/canceled and sold excluded, no P&L or mutation');
