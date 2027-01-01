import {SEED,INITIAL} from './generated.mjs';
import {reconcileRoster} from './engine.mjs';

// One statement obtains a database snapshot of the roster and last observed market state.
// On commit, roster revision AND gx_state.at are both CAS checked.
const READ='SELECT (SELECT at FROM gx_state WHERE id=1) AS state_at, (SELECT payload FROM gx_state WHERE id=1) AS state_payload, COALESCE((SELECT revision FROM gx_roster WHERE id=1),0) AS revision, (SELECT payload FROM gx_roster WHERE id=1) AS roster_payload';
export async function loadMarketContext(env){
 const row=await env.DB.prepare(READ).first();
 if(!row||!Number.isSafeInteger(row.revision)||row.revision<0)throw Error('roster snapshot unavailable');
 const revision=row.revision;
 const roster=revision?JSON.parse(row.roster_payload):{members:SEED.members,retired:{}};
 if(!Array.isArray(roster?.members)||!roster.retired||typeof roster.retired!=='object'||Array.isArray(roster.retired))throw Error('invalid stored roster');
 if(revision&&!row.state_payload)throw Error('approved roster missing matching market state');
 const seed={...SEED,members:roster.members};
 const raw=row.state_payload?JSON.parse(row.state_payload):INITIAL;
 // First migrate a pre-Studio saved state against the bundled seed, since it may
 // not yet carry stable membership mappings. All commits thereafter carry them.
 const migrated=raw.roster?raw:reconcileRoster(SEED,raw);
 const state=reconcileRoster(seed,migrated);
 const stateAt=row.state_at??null;
 if(stateAt!==null&&state.lastAt!==stateAt)throw Error('state timestamp mismatch');
 return {seed,state,revision,stateAt,roster};
}

export const revisionGuard='COALESCE((SELECT revision FROM gx_roster WHERE id=1),0)=?';
// The scheduled batch can include these same guarded statements alongside
// its history writes. A manual edit or a newer observation wins the race.
export function rosterStatements(env,base,next,audit,at,commitId){
 const revision=base.revision+1;
 return [
  env.DB.prepare(`INSERT INTO gx_roster(id,revision,at,payload,commit_id)
   SELECT 1,?,?,?,? WHERE ${revisionGuard}
   AND COALESCE((SELECT at FROM gx_state WHERE id=1),-1)=?
   ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,at=excluded.at,payload=excluded.payload,commit_id=excluded.commit_id
   WHERE gx_roster.revision=?`).bind(revision,at,JSON.stringify(next.roster),commitId,base.revision,base.stateAt??-1,base.revision),
  env.DB.prepare(`INSERT INTO gx_state(id,at,payload)
   SELECT 1,?,? WHERE (SELECT commit_id FROM gx_roster WHERE id=1)=?
   ON CONFLICT(id) DO UPDATE SET at=excluded.at,payload=excluded.payload`).bind(next.state.lastAt,JSON.stringify(next.state),commitId),
  env.DB.prepare(`INSERT INTO gx_roster_audit(revision,at,commit_id,payload)
   SELECT ?,?,?,? WHERE (SELECT commit_id FROM gx_roster WHERE id=1)=?`).bind(revision,at,commitId,JSON.stringify(audit),commitId)
 ];
}
export async function commitRoster(env,base,next,audit,at,commitId){
 const result=await env.DB.batch(rosterStatements(env,base,next,audit,at,commitId));
 return result[0]?.meta?.changes===1;
}
export async function listRosterAudit(env){
 const a=await env.DB.prepare('SELECT revision,at,payload FROM gx_roster_audit ORDER BY revision DESC LIMIT 50').all();
 return (a.results||[]).map(x=>({revision:x.revision,at:x.at,...JSON.parse(x.payload)}));
}
