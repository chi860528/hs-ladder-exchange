import {resolve} from "node:path";

// Preview and the six-product Windows host have different ledger semantics.
// Never reuse the installed broadcaster's data directory by default.
export function dataDir({env=process.env,platform=process.platform}={}){
 if(env.NAGI_DATA_DIR)return resolve(env.NAGI_DATA_DIR);
 const root=platform==="win32"&&env.LOCALAPPDATA?resolve(env.LOCALAPPDATA,"NAGI-Ladder-Exchange"):".";
 return resolve(root,".nagi-local-v34-preview");
}
