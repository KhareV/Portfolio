import { ArrowUpRight } from "lucide-react";
import { LEETCODE_PROFILE } from "../../lib/leetcodeStats";

// LeetCode, set like the archive's other notes: one figure, one bar, one list.
const DIFFICULTY = [
  ["easy", "Easy", "#315d49"],
  ["medium", "Medium", "#ae8747"],
  ["hard", "Hard", "#a95d41"],
];

export default function ProblemLedger({ ledger }) {
  const { solved, totals, ranking, topics } = ledger;
  const most = Math.max(1, ...topics.map((t) => t.solved));
  return (
    <div className="archive-notes problem-ledger">
      <section className="ledger-total">
        <h3>LeetCode</h3>
        <a href={LEETCODE_PROFILE} target="_blank" rel="noreferrer">
          <b>{solved.all}</b>
          <span>problems solved <ArrowUpRight size={13} /></span>
        </a>
        {ranking ? <p>Global rank {ranking.toLocaleString("en-US")}</p> : null}
      </section>
      <section>
        <h3>By difficulty</h3>
        <div className="language-bar" role="img" aria-label={`${solved.easy} easy, ${solved.medium} medium, ${solved.hard} hard`}>
          {DIFFICULTY.map(([key, , color]) => <i key={key} style={{ flex: solved[key], background: color }} />)}
        </div>
        <ul className="ledger-key">
          {DIFFICULTY.map(([key, label, color]) => (
            <li key={key} style={{ "--ink": color }}>
              <span className="ledger-label">{label}</span>
              <b>{solved[key]}</b>
              <small>of {totals[key].toLocaleString("en-US")}</small>
              {/* How much of LeetCode's pool at this difficulty is cleared. */}
              <span className="ledger-track"><i style={{ width: `${Math.min(100, (solved[key] / totals[key]) * 100)}%` }} /></span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>Strongest topics</h3>
        <ol className="topic-bars">
          {topics.map((topic) => (
            <li key={topic.name}>
              <span>{topic.name}</span>
              <i style={{ width: `${(topic.solved / most) * 100}%` }} />
              <b>{topic.solved}</b>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
