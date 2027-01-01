import assert from "node:assert/strict";
import test from "node:test";
import {locatePlayer, locatePlayerByQuery} from "../worker/player-locator.mjs";
import {searchRegionalFromProvider} from "./rank-search.mjs";
import {newRegions, processRegional} from "./regions.mjs";

const region = "US";
const now = Date.parse("2027-01-02T12:00:00+08:00");
function page(query, {season = 159, hit = false, totalPages = 30} = {}) {
  return {ok: true, status: 200, data: {
    region, seasonId: season, observedAt: now, totalPages, isFallback: false,
    rows: [{rank: (query.page - 1) * 25 + 10, accountid: hit ? "Nagitololz" : "Other"}]
  }};
}

test("a previous season hit cannot win a current lookup, even on the hint page", async () => {
  for (const target of [2, 3]) {
    const provider = q => page(q, {season: q.page === 1 ? 159 : 158, hit: q.page === target});
    const direct = await locatePlayerByQuery({region, hint: 2}, provider);
    const overHttp = await locatePlayer(new URL("https://example.invalid/?region=US&hint=2"), provider);
    assert.deepEqual(overHttp, direct);
    assert.equal(direct.status, 503);
    assert.equal(direct.data.rows, undefined);
  }
});

test("one search pins the season and stops at the actual end of the board", async () => {
  const trace = [];
  const result = await locatePlayerByQuery({region, hint: 2}, q => {
    trace.push([q.page, q.season]);
    return page(q, {totalPages: 2, hit: q.page === 2});
  });
  assert.deepEqual(trace, [[1, ""], [2, "159"]]);
  assert.equal(result.data.foundPage, 2);
  const short = await locatePlayerByQuery({region, hint: 18}, q => {
    assert.equal(q.page, 1);
    return page(q, {totalPages: 1});
  });
  assert.equal(short.status, 404);
  assert.deepEqual(short.data.checkedPages, [1]);
});

test("missing current first page never falls through to a cached hint", async () => {
  const result = await locatePlayerByQuery({region, hint: 2}, q =>
    q.page === 1 ? {ok: false, status: 503} : page(q, {hit: true}));
  assert.equal(result.status, 503);
  assert.equal(result.data.rows, undefined);
});

test("an interrupted sweep keeps the first unverified page in the next search", async () => {
  const state = newRegions();
  const tracker = state.trackers.US;
  Object.assign(tracker, {scanning: true, hint: 4, scanSeason: 159, last: null});
  const miss = await searchRegionalFromProvider(q =>
    q.page === 5 ? {ok: false, status: 503} : page(q), region, tracker);
  processRegional(state, region, miss, now);
  assert.ok(tracker.hint <= 5, "page 5 must be retried");
  const next = await searchRegionalFromProvider(q => page(q, {hit: q.page === 5}), region, tracker);
  assert.equal(next.data.foundPage, 5);
});

test("a partial scan with an apparent match cannot hide a duplicate on the missing page", async () => {
  const tracker = {hint: 4, scanSeason: 159, scanning: true, last: null};
  const response = await searchRegionalFromProvider(q =>
    q.page === 5 ? {ok: false, status: 503} : page(q, {hit: q.page === 6}), region, tracker);
  assert.equal(response.status, 503);
  assert.equal(response.data.rows, undefined);
});

test("live scan respects the public request budget and explicit seasons keep their full window", async () => {
  for (const [season, pages] of [["", [1, 4, 5]], ["158", [4, 5, 6]]]) {
    const trace = [];
    const response = await locatePlayerByQuery({region, scan: true, hint: 4, season}, q => {
      trace.push(q.page);
      return page(q, {season: season ? Number(season) : 159});
    });
    assert.equal(response.status, 404);
    assert.deepEqual(response.data.checkedPages, pages);
    assert.deepEqual(trace, pages);
  }
});
