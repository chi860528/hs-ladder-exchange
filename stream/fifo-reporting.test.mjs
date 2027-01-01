import test from "node:test";
import assert from "node:assert/strict";
import {activeLots, planClose, planSwitch} from "./positions.mjs";
import {accountPerformance, accountPerformances} from "./account-performance.mjs";

const mark = (price, observedAt) => ({price, observedAt, season: 159});
const inverse = (price, at) => ({...mark(price, at), seriesId: "s1"});
const grant = (uid, units, price, at) => ({
  uid, alias: "Viewer " + uid, state: "granted", instrument: "long", units,
  fulfilledAt: at, referenceAt: at, reference: mark(price, at)
});

test("FIFO closes and a switch reconcile with both account reports", () => {
  // The oldest lot belongs to another account. Insert the target lots out of order.
  const ledger = {
    events: {
      "r:other": grant("8", 9, 160, 5),
      "r:later": grant("9", 4, 120, 20),
      "r:first": grant("9", 3, 100, 10)
    },
    closes: [],
    switches: []
  };
  ledger.closes.push(planClose(ledger, {
    id: "c:before_switch_0001", uid: "9", from: "long", quantity: 2,
    at: 30, sourceQuote: mark(130, 30)
  }));
  const trade = planSwitch(ledger, {
    id: "s:switch_direction_1", uid: "9", from: "long", quantity: 3,
    at: 40, sourceQuote: mark(140, 40), reference: inverse(70, 40)
  });
  assert.deepEqual(trade.consumed.map(c => [c.lotId, c.units]), [["r:first", 1], ["r:later", 2]]);
  ledger.switches.push(trade);
  ledger.closes.push(planClose(ledger, {
    id: "c:after_switch_00001", uid: "9", from: "inverse", quantity: 1,
    at: 50, sourceQuote: inverse(80, 50)
  }));
  assert.deepEqual(ledger.closes.map(c => c.afterSwitchCount), [0, 1]);

  const before = structuredClone(ledger);
  const lots = activeLots(ledger);
  assert.deepEqual(Object.fromEntries(lots.map(l => [l.lotId, l.units])), {
    "r:other": 9, "r:later": 2, [trade.id]: 2
  });
  const quote = {
    region: "AP", player: "Nagitololz", rank: 10, season: 159, observedAt: 60,
    market: {price: 150}, inverse: inverse(90, 60)
  };
  const reports = accountPerformances(ledger, quote, 60);
  assert.equal(reports.size, 2);
  for (const uid of ["8", "9"]) {
    assert.deepEqual(accountPerformance(ledger, uid, quote, 60), reports.get(uid));
  }
  assert.equal(reports.get("8").lifetime.gain, 9 * (150 - 160));
  const report = reports.get("9").lifetime;
  // Realized 150 across both closes and the source leg of the switch.
  assert.equal(report.realized, 2 * (130 - 100) + (140 - 100) + 2 * (140 - 120) + (80 - 70));
  assert.equal(report.unrealized, 2 * (150 - 120) + 2 * (90 - 70));
  assert.equal(report.basis, 3 * 100 + 4 * 120 + 3 * 70);
  assert.equal(report.gain, 250);
  assert.equal(report.partial, false);
  assert.deepEqual(ledger, before);
});
