// LeetCode's public GraphQL answers server-side requests only (it rejects
// cross-origin browsers), so /api/leetcode reads it and this module turns the
// reply into the small, validated record the archive shows.

export const LEETCODE_USERNAME = "kharevedant05";
export const LEETCODE_PROFILE = `https://leetcode.com/u/${LEETCODE_USERNAME}/`;
export const LEETCODE_QUERY = `query ledger($username: String!) {
  allQuestionsCount { difficulty count }
  matchedUser(username: $username) {
    profile { ranking }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
    tagProblemCounts {
      advanced { tagName problemsSolved }
      intermediate { tagName problemsSolved }
      fundamental { tagName problemsSolved }
    }
  }
}`;

const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const count = (value) => (Number.isInteger(value) && value >= 0 ? value : null);
const byDifficulty = (list) =>
  Object.fromEntries((Array.isArray(list) ? list : []).map((row) => [row?.difficulty, count(row?.count)]));

/** GraphQL reply → ledger record, or null when anything essential is missing. */
export function readLeetcode(payload, asOf = new Date().toISOString().slice(0, 10)) {
  const user = payload?.data?.matchedUser;
  const solved = byDifficulty(user?.submitStatsGlobal?.acSubmissionNum);
  const totals = byDifficulty(payload?.data?.allQuestionsCount);
  if (!user || [...DIFFICULTIES, "All"].some((d) => solved[d] === null || solved[d] === undefined)) return null;
  if (DIFFICULTIES.some((d) => !totals[d])) return null;
  const tags = user.tagProblemCounts || {};
  const topics = ["advanced", "intermediate", "fundamental"]
    .flatMap((level) => (Array.isArray(tags[level]) ? tags[level] : []))
    .filter((tag) => typeof tag?.tagName === "string" && count(tag.problemsSolved))
    .sort((a, b) => b.problemsSolved - a.problemsSolved || a.tagName.localeCompare(b.tagName))
    .slice(0, 5)
    .map((tag) => ({ name: tag.tagName, solved: tag.problemsSolved }));
  return {
    asOf,
    username: LEETCODE_USERNAME,
    solved: { all: solved.All, easy: solved.Easy, medium: solved.Medium, hard: solved.Hard },
    totals: { easy: totals.Easy, medium: totals.Medium, hard: totals.Hard },
    ranking: count(user.profile?.ranking),
    topics,
  };
}

/** A record fetched later (or stored) is only used if it is well formed. */
export function isLedger(value) {
  return (
    !!value &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.asOf) &&
    ["all", "easy", "medium", "hard"].every((k) => count(value.solved?.[k]) !== null) &&
    ["easy", "medium", "hard"].every((k) => count(value.totals?.[k])) &&
    Array.isArray(value.topics) &&
    value.topics.every((t) => typeof t?.name === "string" && count(t.solved))
  );
}
