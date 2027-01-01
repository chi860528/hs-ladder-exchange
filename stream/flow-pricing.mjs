// Shared saturation kernel only; each model owns its own ledger selection rules.
export const MAX_PREMIUM=.05,ACCOUNT_SCALE=500,MARKET_BUFFER=2;
export function computeFlowPressure(accounts,{scale=ACCOUNT_SCALE,buffer=MARKET_BUFFER}={}){
 let net=0,gross=0;
 for(const raw of accounts.values()){
  const w=raw/(scale+Math.abs(raw));net+=w;gross+=Math.abs(w);
 }
 return {net,gross,ratio:gross?net/gross:0,pressure:net/(buffer+gross)};
}

export const halfLifeDecay=(units,elapsed,halfLife)=>units*Math.pow(0.5,elapsed/halfLife);

// Upgrade calibration expires at the next weekly/manual reset.
export function calibratedPremium(flow,cal){
 const p=flow.pressure;
 if(!cal||cal.epochId!==flow.epochId||!Number.isFinite(cal.pressure)||Math.abs(cal.pressure)>=1||!Number.isFinite(cal.adjustment)||Math.abs(cal.adjustment)>=MAX_PREMIUM)return MAX_PREMIUM*p;
 const a=cal.pressure,b=cal.adjustment;
 return p>=a?b+(MAX_PREMIUM-b)*(p-a)/(1-a):b+(b+MAX_PREMIUM)*(p-a)/(1+a);
}

// Both V22 and V29 anchor migration to an actual close in the same epoch.
// Model selection and any existing calibration stay in their respective adapters.
export function calibrationAtClose(flow,last,epochId){
 if(!last||epochId!==flow.epochId||!(last.long>0)||!(last.fundamental>0))return null;
 const adjustment=last.long/last.fundamental-1;
 if(!Number.isFinite(adjustment)||Math.abs(adjustment)>=MAX_PREMIUM)return null;
 return {epochId:flow.epochId,pressure:flow.pressure,adjustment};
}
