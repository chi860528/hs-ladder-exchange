import {activeLots} from "./lots.mjs";

// Query-scoped read model: one strict holdings replay for synchronous consumers
// of the same ledger snapshot. Never retain this across writes or awaits.
// Historical performance intentionally uses its own tolerant event replay.
export function createPositionReadModel(ledger){
 let lots;
 return Object.freeze({
  getLots(source){
   if(source!==ledger)throw Error("Position read model belongs to a different ledger");
   return lots??=Object.freeze(activeLots(ledger));
  }
 });
}
