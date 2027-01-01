// Read-only simulated performance (no balance, payout, action or ledger mutation).
// Keep the public API stable; accounting is split into focused internal modules.
export {accountPerformance,accountPerformances} from "./account-performance/performance.mjs";
