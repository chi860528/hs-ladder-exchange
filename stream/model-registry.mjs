import {marketQuoteV9} from "./market.mjs";
import {marketQuoteV10} from "./sentiment-model.mjs";
import {marketQuoteV11,marketQuoteV12} from "./flow.mjs";
import {marketQuoteV22,directionalFlow,computeMigrationCalibration} from "./flow-v22.mjs";
import {marketQuoteV29,directionalFlowV29,migrationCalibrationV29,limitDailyPopularity} from "./flow-v29.mjs";
import {scaleMarket} from "./season-bridge.mjs";

export const quoteTimestamp=(state,raw,event,now)=>Math.max(event?now:raw.observedAt,(state.series?.lastAt??0)+1);
const noImpact=()=>null;
const simple=(marker,quote,cycle=false,beforeMarket=noImpact)=>Object.freeze({
 marker,cycle,bridge:false,beforeMarket,
 project:(ledger,raw,state,now,view)=>({market:quote(ledger,raw,now,view),calibration:null})
});
const MODELS=Object.freeze({
 v9:simple("modelV9At",marketQuoteV9),
 v10:simple("modelV10At",marketQuoteV10,true),
 v11:simple("modelV11At",marketQuoteV11,true),
 v12:simple("modelV12At",marketQuoteV12,true,(ledger,live,state,now)=>marketQuoteV12(ledger,live,now)),
 v22:Object.freeze({
  marker:"modelV22At",cycle:true,bridge:true,calibrationField:"marketV22Calibration",
  project(ledger,raw,state,now,view){
   // Flow is read from this exact snapshot once, including in a migration.
   const flow=directionalFlow(ledger,now,view?.epoch.id);
   const calibration=computeMigrationCalibration(flow,{
    lastPoint:state.points?.at(-1),currentModel:state.marketModel,
    currentEpochId:state.marketEpochId,existingCalibration:state.marketV22Calibration
   });
   return {market:marketQuoteV22(ledger,raw,now,calibration,flow,view),calibration};
  },
  beforeMarket:(ledger,live,state,now)=>scaleMarket(marketQuoteV22(ledger,live,now,state.marketV22Calibration),state.continuity,live.season)
 }),
 v29:Object.freeze({
  marker:"modelV29At",cycle:true,bridge:true,calibrationField:"marketV29Calibration",
  project(ledger,raw,state,now,view,support){
   const flow=directionalFlowV29(ledger,now,view?.epoch.id);
   const calibration=migrationCalibrationV29(ledger,state,now,flow);
   return {market:marketQuoteV29(ledger,raw,now,calibration,support,flow,view),calibration};
  },
  beforeMarket(ledger,live,state,now,support){
   const raw=marketQuoteV29(ledger,live,now,state.marketV29Calibration,support);
   const scaled=scaleMarket(raw,state.continuity,live.season);
   return limitDailyPopularity(scaled,state,live.season,quoteTimestamp(state,live,true,now),live).market;
  },
  limit:limitDailyPopularity,
  dailyBaseField:"marketV29DailyBase"
 })
});
// Preserve the previous V9 fallback for unknown strings, including the caller's
// requested model name in state and change detection.
export const modelSpec=model=>typeof model==="string"&&Object.hasOwn(MODELS,model)?MODELS[model]:MODELS.v9;
