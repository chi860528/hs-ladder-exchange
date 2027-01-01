import {sendFeed} from "./feed-transport.mjs";
export function independentConfig(origin,key){
 if(typeof origin!=="string"||typeof key!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(key))throw Error("配對資料格式錯誤");
 let u;try{u=new URL(origin)}catch{throw Error("請填寫完整 HTTPS 網址")}
 if(u.protocol!=="https:"||u.origin!==origin||u.username||u.password||u.port||!/^hs-ladder-exchange(?:-[a-z0-9]+)?\.[a-z0-9-]+\.workers\.dev$/.test(u.hostname))throw Error("網址必須為核對過的獨立皓賢 Workers 網址，不含斜線或路徑");
 return {origin,key};
}
export async function sendIndependent({origin,key},payload,encrypted,fetcher=fetch,current){
 return sendFeed(independentConfig(origin,key),payload,encrypted,fetcher,current);
}
