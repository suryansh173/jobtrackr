import { api } from "./api";
import { Application, STATUSES, Status } from "./types";

function scoreClass(n: number) {
  return n >= 60 ? "high" : n >= 35 ? "mid" : "low";
}

export default function Board({ apps, onChange }: { apps: Application[]; onChange: () => void }) {
  async function move(a: Application, status: Status) {
    await api.update(a.id, { company: a.company, title: a.title, status, jobDescription: a.jobDescription, notes: a.notes });
    onChange();
  }
  async function remove(a: Application) {
    if (!confirm(`Delete ${a.title} at ${a.company}?`)) return;
    await api.remove(a.id);
    onChange();
  }

  return (
    <div className="board">
      {STATUSES.map((s) => {
        const items = apps.filter((a) => a.status === s);
        return (
          <div key={s} className="column">
            <h3>
              {s} <span className="count">{items.length}</span>
            </h3>
            {items.map((a) => (
              <div key={a.id} className="ticket">
                <div className="title">{a.title}</div>
                <div className="muted">{a.company}</div>
                {a.matchScore !== null && <span className={`score ${scoreClass(a.matchScore)}`}>{a.matchScore}% match</span>}
                <div className="row">
                  <select value={a.status} onChange={(e) => move(a, e.target.value as Status)}>
                    {STATUSES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <button className="link danger" onClick={() => remove(a)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
