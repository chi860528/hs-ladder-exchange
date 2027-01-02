// PR #1 (593b29e). Keep file-format validation outside the durable journal.
import {createJournal} from "./transaction-journal.mjs";
export {atomicWrite,JOURNAL,INVERSE,REGIONS} from "./transaction-journal.mjs";
import {validateLedger} from "./migration.mjs";
import {validateRegionState} from "./regions.mjs";
import {validateContinuity} from "./continuity-schema.mjs";
import {validateNagi2Ledger} from "./nagi2-ledger.mjs";
import {validateSupportLedger} from "./support-ledger.mjs";

export function createMarketTransaction(dir,options){
 return createJournal(dir,{validateLedger,validateRegionState,validateNagi2Ledger,validateSupportLedger,
  validateInverse:s=>validateContinuity(s.continuity)
 },options);
}
