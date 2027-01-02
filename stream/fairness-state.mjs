// Compatibility import for the preview entry point. The deployed Worker owns
// the shared rank-pricing implementation; the desktop package copies it verbatim.
export * from '../world-market-v1/worker/fairness-state.mjs';
