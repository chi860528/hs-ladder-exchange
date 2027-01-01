import {result} from "./http.mjs";
import {validRegion, validSeason, validPage} from "./leaderboard-page.mjs";
import {openLeaderboard, locatedPlayer} from "./leaderboard-query.mjs";

export async function locatePlayer(url, fetchLeaderboard) {
  const params = url.searchParams;
  return locatePlayerByQuery({
    season: params.get("season") || "", region: params.get("region") || "AP",
    scan: params.get("scan") === "1", hint: Number(params.get("hint") || "2")
  }, fetchLeaderboard);
}

// Keep the public lookup bounded to three pages in scan mode, five otherwise.
// The season probe is part of that budget, and is never downloaded twice.
export async function locatePlayerByQuery({season = "", region = "AP", scan = false, hint = 2}, provider) {
  if (!validRegion(region) || !validSeason(season) || !validPage(hint)) {
    return result({error: "無效的賽季或頁碼"}, 400);
  }
  const board = await openLeaderboard(provider, region, {season});
  if (!board) return result({region, error: "官方首頁季別尚未確認"}, 503);
  const nearby = scan ? [hint, hint + 1, hint + 2] : [hint, hint - 1, hint + 1, 1, 2, 3];
  const order = season ? nearby : [1, ...nearby];
  const pages = [...new Set(order)].filter(p => validPage(p) && p <= board.maxPages)
    .slice(0, scan ? 3 : 5);
  const checked = [];
  // Avoid speculative reads after a verified hint. Check simultaneous matches
  // for ambiguity, and never report an unverified batch as a clean miss.
  const priority = new Set(season ? [hint] : [1, hint]);
  const batches = pages.filter(p => priority.has(p)).map(p => [p]);
  batches.push(pages.filter(p => !priority.has(p)));
  for (const batch of batches) {
    if (!batch.length) continue;
    const {rows, found, conflict, incomplete} = await board.group(batch);
    if (conflict || incomplete) {
      return result({region, error: "跨頁資料不完整或有重名，未採用任何名次"}, 503);
    }
    if (found) return result(locatedPlayer(found));
    checked.push(...rows);
  }
  const {d} = checked[0];
  return result({
    region, seasonId: d.seasonId, totalPages: d.totalPages, observedAt: d.observedAt,
    checkedPages: checked.map(x => x.p), error: "未在已核對的排行榜頁面找到 Nagitololz。"
  }, 404);
}
