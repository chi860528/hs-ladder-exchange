// Quote identity and payload are independent of the projection/state machine.
export function isQuoteUnchanged(previous,raw,market,model,{epochChanged,breadthChanged}){
 return !epochChanged&&!breadthChanged&&previous&&!previous.isFallback
  &&previous.observedAt===raw.observedAt&&previous.rank===raw.rank&&previous.season===raw.season
  &&previous.market?.model===model&&previous.market?.price===market.price
  &&JSON.stringify(previous.includedRegions||[])===JSON.stringify(raw.includedRegions||[]);
}

export function buildQuotePayload(raw,market,quoteAt){
 return {region:raw.region,player:raw.player,season:raw.season,rank:raw.rank,observedAt:raw.observedAt,isFallback:false,market,quoteAt,
  ...(raw.region==="GLOBAL"?{fundamentalPrice:raw.fundamentalPrice,primaryRegion:raw.primaryRegion,includedRegions:raw.includedRegions,regionBaseAt:raw.regionBaseAt,regionBaseReason:raw.regionBaseReason}:{})};
}
