import { useCallback, useEffect, useState } from "react";
import { api, hasToken, setToken } from "./api";
import Auth from "./Auth";
import AppForm from "./AppForm";
import Board from "./Board";
import ResumePanel from "./ResumePanel";
import type { Application } from "./types";

export default function App() {
  const [email, setEmail] = useState<string | null>(hasToken() ? localStorage.getItem("email") : null);
  const [apps, setApps] = useState<Application[]>([]);

  const load = useCallback(() => {
    api.list().then(setApps).catch(() => {});
  }, []);

  useEffect(() => {
    const onLogout = () => setEmail(null);
    window.addEventListener("logout", onLogout);
    return () => window.removeEventListener("logout", onLogout);
  }, []);

  useEffect(() => {
    if (email) load();
  }, [email, load]);

  if (!email) return <Auth onAuthed={setEmail} />;

  const applied = apps.filter((a) => a.status !== "wishlist").length;
  const interviews = apps.filter((a) => a.status === "interview" || a.status === "offer").length;

  return (
    <div className="container">
      <header>
        <h1>JobTrackr</h1>
        <div className="row">
          <span className="muted">{email}</span>
          <button className="secondary" onClick={() => { setToken(null); setEmail(null); }}>Log out</button>
        </div>
      </header>
      <div className="stats">
        <div><strong>{apps.length}</strong><span>tracked</span></div>
        <div><strong>{applied}</strong><span>applied</span></div>
        <div><strong>{interviews}</strong><span>interviews / offers</span></div>
      </div>
      <div className="grid2">
        <ResumePanel onSaved={load} />
        <AppForm onCreated={load} />
      </div>
      <Board apps={apps} onChange={load} />
    </div>
  );
}
