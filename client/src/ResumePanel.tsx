import { useEffect, useState } from "react";
import { api } from "./api";

export default function ResumePanel({ onSaved }: { onSaved: () => void }) {
  const [resume, setResume] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    api.getResume().then((r) => setResume(r.resume)).catch(() => {});
  }, []);

  async function save() {
    setStatus("Saving...");
    try {
      await api.saveResume(resume);
      setStatus("Saved. Match scores updated.");
      onSaved();
    } catch (e) {
      setStatus((e as Error).message);
    }
  }

  return (
    <section className="card">
      <h2>Your resume</h2>
      <p className="muted">Paste your resume text. It is used to score every job description you add.</p>
      <textarea rows={8} value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Paste resume text here..." />
      <div className="row">
        <button onClick={save}>Save resume</button>
        <span className="muted">{status}</span>
      </div>
    </section>
  );
}
