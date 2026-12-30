import {resolve} from "node:path";
export const dataDir=()=>resolve(process.env.NAGI_DATA_DIR||(process.platform==="win32"&&process.env.LOCALAPPDATA?resolve(process.env.LOCALAPPDATA,"NAGI-Ladder-Exchange","data"):".nagi-local"));
