// Protocol v1: keep these domain separators and wire encodings unchanged.
import {createHmac,createHash,createCipheriv,randomBytes} from "node:crypto";
export const digest=s=>createHash("sha256").update(s).digest();
export const hmac=(key,s)=>createHmac("sha256",key).update(s).digest();
export const holderCode=(secret,uid)=>"NAGI-"+hmac(secret,String(uid)).subarray(0,16).toString("base64url");
export const lookupHash=code=>digest("lookup:"+code).toString("hex");
export const holderKey=code=>digest("encryption:"+code);
export const twitchLookup=(publisherHash,uid)=>hmac(publisherHash,"twitch-lookup:"+uid).toString("hex");
export const twitchKey=(publisherHash,uid)=>hmac(publisherHash,"twitch-encryption:"+uid);
export function seal(payload,key){
 const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,iv);
 const encrypted=Buffer.concat([cipher.update(JSON.stringify(payload),"utf8"),cipher.final(),cipher.getAuthTag()]);
 return {iv:iv.toString("base64url"),data:encrypted.toString("base64url")};
}
