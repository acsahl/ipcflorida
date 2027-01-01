import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext.jsx";

// Chapters the plan never schedules have no (date, section) to complete, so
// they're checked off by book and chapter instead.
const STORAGE_KEY = "bbr.chapters.v1";

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveLocal(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function withCheck(state, key, on) {
  const next = { ...state };
  if (on) next[key] = 1;
  else delete next[key];
  return next;
}

export default function useChapterChecks() {
  const { token } = useAuth();
  const [checks, setChecks] = useState(() => loadLocal());

  useEffect(() => {
    if (!token) {
      setChecks(loadLocal());
      return;
    }
    let cancelled = false;
    setChecks({});
    fetch("/api/chapters-me", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((data) => {
        if (cancelled) return;
        const next = {};
        for (const c of data.chapters) next[`${c.book}|${c.chapter}`] = 1;
        setChecks(next);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [token]);

  const isChapterChecked = useCallback(
    (book, chapter) => Boolean(checks[`${book}|${chapter}`]),
    [checks]
  );

  const setChapterChecked = useCallback(async (book, chapter, complete) => {
    const key = `${book}|${chapter}`;
    setChecks((prev) => withCheck(prev, key, complete));

    if (!token) {
      saveLocal(withCheck(loadLocal(), key, complete));
      return;
    }
    try {
      const r = await fetch("/api/chapters-set", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ book, chapter, complete }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
    } catch {
      // Didn't save, so don't leave it looking saved.
      setChecks((prev) => withCheck(prev, key, !complete));
    }
  }, [token]);

  return { isChapterChecked, setChapterChecked };
}
