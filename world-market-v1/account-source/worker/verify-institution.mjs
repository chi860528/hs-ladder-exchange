// Scheduled read-only post-migration verification. No client-facing route,
// credential, user data, or grant request. The public health flag is boolean.
export async function verifyInstitutionReads(db,owner){
 const env={DB:db,BOOK_MARGIN:'active',BROKER_OWNER:owner};
 const {bySymbol}=await capitalSnapshot(env,null,false,true);
 if(!PAPER_SYMBOLS.every(s=>bySymbol[s].reconciled))return false;
 const page=await creditPage(env,'');if(!page.rows.length||page.identityUnavailable)return false;
 const rows=await rosterRows(db,'SELECT account_id,balance_cents,realized_cents,revision,positions_json FROM paper_accounts WHERE account_id>? AND account_id<>? ORDER BY account_id LIMIT ?', '',BROKER_ACCOUNT_ID,1000);
 const orders=await rosterRows(db,obSelect+"WHERE o.status='open' AND o.account_id<>?",BROKER_ACCOUNT_ID);
 const locks=rosterLocks(orders);
 for(const row of rows)rosterItem(row,locks.get(row.account_id),null,null,{});
 const who=await creditAccount(env,owner,true);
 const lookup=await creditLookup(env,owner,crypto.randomUUID());
 return !!who&&!!lookup.account&&Array.isArray(await creditHistory(env,owner));
}
