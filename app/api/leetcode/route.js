import { LEETCODE_QUERY, LEETCODE_USERNAME, readLeetcode } from "../../lib/leetcodeStats";
import snapshot from "../../components/archive/leetcode.snapshot.json";

export const revalidate = 21600;

export async function GET() {
  try {
    const response = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: "https://leetcode.com" },
      body: JSON.stringify({ query: LEETCODE_QUERY, variables: { username: LEETCODE_USERNAME } }),
      signal: AbortSignal.timeout(6000),
    });
    const ledger = response.ok ? readLeetcode(await response.json()) : null;
    if (ledger) return Response.json(ledger);
  } catch { /* LeetCode occasionally rate-limits or changes its schema. */ }
  return Response.json(snapshot);
}
