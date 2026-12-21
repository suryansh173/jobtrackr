import { FormEvent, useState } from "react";
import { api } from "./api";
import { AppInput, MatchResult, STATUSES } from "./types";

const empty: AppInput = { company: "", title: "", status: "wishlist", jobDescription: "", notes: "" };

export default function AppForm({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState<AppInput>(empty);
  const [match, setMatch] = useState<MatchResult | null>(null);
  const [error, setError] = useState("");

  const set = <K extends keyof AppInput>(k: K, v: AppInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function check() {
    setError("");
    try {
      setMatch(await api.match(form.jobDescription));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.create(form);
      setForm(empty);
      setMatch(null);
      onCreated();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Add application</h2>
      <div className="grid2">
        <label>
          Company
          <input value={form.company} onChange={(e) => set("company", e.target.value)} required />
        </label>
        <label>
          Role
          <input value={form.title} onChange={(e) => set("title", e.target.value)} required />
        </label>
      </div>
      <label>
        Status
        <select value={form.status} onChange={(e) => set("status", e.target.value as AppInput["status"])}>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Job description
        <textarea rows={5} value={form.jobDescription} onChange={(e) => set("jobDescription", e.target.value)} />
      </label>
      {error && <div className="error">{error}</div>}
      {match && (
        <div className="match">
          <strong>Match: {match.score}%</strong>
          <span className="muted"> (keyword coverage {match.coverage}%, similarity {match.similarity}%)</span>
          <div className="chips">
            {match.matched.slice(0, 10).map((t) => (
              <span key={t} className="chip ok">{t}</span>
            ))}
            {match.missing.slice(0, 10).map((t) => (
              <span key={t} className="chip miss">{t}</span>
            ))}
          </div>
          <div className="muted">Green: found in your resume. Red: missing from your resume.</div>
        </div>
      )}
      <div className="row">
        <button type="button" className="secondary" onClick={check} disabled={!form.jobDescription.trim()}>
          Check match
        </button>
        <button>Add</button>
      </div>
    </form>
  );
}
