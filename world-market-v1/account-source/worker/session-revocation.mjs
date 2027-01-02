// Browser session revocation is checked only after the cookie signature has
// passed verification. Old signed cookies are supported until expiry unless
// explicitly revoked. No Twitch UID, identity, token or nonce stored verbatim.
async function browserSessionRevocationKey(q){
 const data=new TextEncoder().encode(JSON.stringify([q.account,q.nonce,q.iat,q.exp]));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function browserSessionRevoked(db,q,now){
 if(q.exp<=now)return true;
 // Missing table or unavailable DB fails closed at the caller (503).
 const row=await db.prepare('SELECT 1 found FROM holder_session_revocations WHERE session_hash=? AND expires_at>?')
  .bind(await browserSessionRevocationKey(q),now).first();
 if(row===null)return false;
 if(row?.found!==1)throw Error('Revocation lookup failed');
 return true;
}
export async function revokeBrowserSession(db,q,now){
 if(q.exp<=now)return;
 const id=await browserSessionRevocationKey(q);
 const r=await db.prepare('INSERT INTO holder_session_revocations(session_hash,expires_at) VALUES(?,?) ON CONFLICT(session_hash) DO NOTHING')
  .bind(id,q.exp).run();
 // The offline SQLite adapter returns only meta.changes. Treat a silent
 // write or an unexpected response as an error; allow concurrent logouts.
 if(!r||r.success===false||r.error||(r.success!==true&&r.meta?.changes!==1&&r.meta?.changes!==0))
  throw Error('Revocation not committed');
 if(r.meta?.changes===0&&!await browserSessionRevoked(db,q,now))throw Error('Revocation missing');
}
export async function purgeExpiredSessions(db,now){
 return db.prepare('DELETE FROM holder_session_revocations WHERE expires_at<=?').bind(now).run();
}
