// Compatibility entry point; aggregation and rendering are separately testable.
import {randomBytes} from "node:crypto";
import {buildAdminViewModel} from "./admin-viewmodel.mjs";
import {renderAdminPage} from "./views/admin-page.mjs";
export {adminRows,buildAdminViewModel} from "./admin-viewmodel.mjs";
export {accountNames,fetchTwitchUsers} from "./twitch-users.mjs";
export function renderAdmin(ledger,q,{now=Date.now(),requestId=()=>randomBytes(18).toString("hex"),...options}={}){
 return renderAdminPage(buildAdminViewModel(ledger,q,now),{...options,requestId});
}
