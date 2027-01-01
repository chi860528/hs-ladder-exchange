// Display-only backtest from actual legacy AP daily OHLC. Never sent to the price engine or ledger.
// Each contiguous segment starts at 100; normalized to 100 at its last close for historical context.
function inverseReferenceDaily(input,dayMs=86400000){
 const sorted=[...input].sort((a,b)=>a.t-b.t),out=[];let seg=[],prior=null,base=100;
 function finish(){if(!seg.length)return;const end=seg.at(-1).c;if(end>0)for(const b of seg){const scale=100/end;out.push({...b,o:b.o*scale,h:b.h*scale,l:b.l*scale,c:b.c*scale})}seg=[]}
 for(const b of sorted){
  if(!Number.isFinite(b.t)||![b.o,b.h,b.l,b.c].every(v=>Number.isFinite(v)&&v>0)){finish();prior=null;base=100;continue}
  if(!prior||b.t-prior.t!==dayMs){finish();prior=null;base=100}
  const prev=prior?.c??b.o,p=x=>base*(2-x/prev),o=p(b.o),h=p(b.l),l=p(b.h),c=p(b.c);
  if(![o,h,l,c].every(v=>Number.isFinite(v)&&v>0)){finish();prior=null;base=100;continue}
  seg.push({t:b.t,o,h,l,c,reference:true});base=c;prior=b
 }
 finish();return out
}
