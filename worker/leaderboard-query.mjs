import {validPage, verifiedPage, playerMatches} from "./leaderboard-page.mjs";

// One short-lived reader per region and lookup. The two callers decide which
// pages to search. Only this layer selects a season and accepts provider data.
export async function openLeaderboard(provider, region, {season = "", floor = 0} = {}) {
  const checked = new Map();
  let pinned = String(season);
  let limit = Infinity;

  async function read(p) {
    const query = {region, page: p, season: pinned};
    try {
      const d = verifiedPage(await provider(query), query);
      if (!d || d.seasonId < 1 || d.totalPages < 0) return null;
      if (p > d.totalPages && !(p === 1 && !d.rows.length && d.totalPages === 0)) return null;
      return {p, d, matches: playerMatches(d)};
    } catch {
      return null;
    }
  }

  // An explicit historical lookup is already pinned and can start at its hint.
  // A live lookup must verify page one before any hint can supply a quote.
  if (!pinned) {
    let first = await read(1);
    if (floor && (!first || first.d.seasonId < floor)) {
      pinned = String(floor);
      first = await read(1);
    }
    if (!first) return null;
    checked.set(1, first);
    pinned = String(first.d.seasonId);
    limit = Math.max(1, first.d.totalPages);
  }

  async function group(pages) {
    const wanted = [...new Set(pages)].filter(p => validPage(p) && p <= limit);
    const fetched = await Promise.all(wanted.map(p => {
      if (!checked.has(p)) checked.set(p, read(p));
      return checked.get(p);
    }));
    const rows = fetched.filter(Boolean);
    const matches = rows.flatMap(x => x.matches.map(row => ({x, row})));
    return {
      rows, incomplete: rows.length !== wanted.length, conflict: matches.length > 1,
      found: matches.length === 1 ? matches[0] : undefined
    };
  }
  return {group, seasonId: Number(pinned), maxPages: limit};
}

export function locatedPlayer({x, row}) {
  return {...x.d, rows: [row], foundPage: x.p};
}
