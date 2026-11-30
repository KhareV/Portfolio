import { test } from "node:test";
import assert from "node:assert/strict";
import { isLedger, readLeetcode } from "../../app/lib/leetcodeStats.js";
import snapshot from "../../app/components/archive/leetcode.snapshot.json" with { type: "json" };

const reply = (overrides = {}) => ({
  data: {
    allQuestionsCount: [
      { difficulty: "All", count: 4128 }, { difficulty: "Easy", count: 979 },
      { difficulty: "Medium", count: 2154 }, { difficulty: "Hard", count: 995 },
    ],
    matchedUser: {
      profile: { ranking: 142520 },
      submitStatsGlobal: { acSubmissionNum: [
        { difficulty: "All", count: 611 }, { difficulty: "Easy", count: 223 },
        { difficulty: "Medium", count: 334 }, { difficulty: "Hard", count: 54 },
      ] },
      tagProblemCounts: {
        advanced: [{ tagName: "Dynamic Programming", problemsSolved: 86 }, { tagName: "Trie", problemsSolved: 0 }],
        intermediate: [{ tagName: "Hash Table", problemsSolved: 118 }],
        fundamental: [{ tagName: "Array", problemsSolved: 287 }, { tagName: "String", problemsSolved: 151 }],
      },
      ...overrides,
    },
  },
});

test("readLeetcode: solved by difficulty, pool sizes, and the five strongest topics", () => {
  const ledger = readLeetcode(reply(), "2026-11-30");
  assert.deepEqual(ledger.solved, { all: 611, easy: 223, medium: 334, hard: 54 });
  assert.deepEqual(ledger.totals, { easy: 979, medium: 2154, hard: 995 });
  assert.equal(ledger.ranking, 142520);
  assert.deepEqual(ledger.topics.map((t) => t.name), ["Array", "String", "Hash Table", "Dynamic Programming"]);
  assert.ok(isLedger(ledger));
});

test("readLeetcode: a missing user or difficulty count yields null, not a half-drawn ledger", () => {
  assert.equal(readLeetcode({ data: { matchedUser: null } }), null);
  assert.equal(readLeetcode(reply({ submitStatsGlobal: { acSubmissionNum: [{ difficulty: "All", count: 611 }] } })), null);
  assert.equal(readLeetcode({ errors: [{ message: "rate limited" }] }), null);
});

test("isLedger: the bundled snapshot is valid and malformed records are refused", () => {
  assert.ok(isLedger(snapshot));
  assert.equal(isLedger({ ...snapshot, solved: { ...snapshot.solved, hard: -1 } }), false);
  assert.equal(isLedger({ ...snapshot, topics: [{ name: "<b>x</b>", solved: "9" }] }), false);
  assert.equal(isLedger(null), false);
});
