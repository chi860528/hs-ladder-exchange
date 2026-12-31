import {initialize,advance,publicSummary,historyPoint} from './worker/engine.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const seed=JSON.parse(readFileSync('data/seed.json')),raw=JSON.parse(readFileSync('data/first-snapshot.json'));const state=initialize(seed),next=advance(seed,state,raw.raw,raw.linked,raw.at);
writeFileSync('data/initial-state.json',JSON.stringify(next));writeFileSync('data/initial-history.json',JSON.stringify([historyPoint(seed,state),historyPoint(seed,next)]));writeFileSync('data/summary.json',JSON.stringify(publicSummary(seed,next)));
console.log(Object.values(publicSummary(seed,next).indices).map(x=>[x.symbol,x.level.toFixed(2),x.activeCount]),publicSummary(seed,next).linked)
