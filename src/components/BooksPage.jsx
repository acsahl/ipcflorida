import { useMemo, useState } from "react";
import { BOOKS, OT_COUNT, buildBookIndex } from "../lib/passages.js";
import ChapterEditModal from "./ChapterEditModal.jsx";
import useChapterChecks from "../hooks/useChapterChecks.js";
import "./BooksPage.css";

const TESTAMENTS = [
  { key: "ot", label: "Old Testament", books: BOOKS.slice(0, OT_COUNT) },
  { key: "nt", label: "New Testament", books: BOOKS.slice(OT_COUNT) },
];

export default function BooksPage({ plan, isComplete, onToggle }) {
  const [filter, setFilter] = useState("all"); // all | started | done
  const [editing, setEditing] = useState(null); // { book, chapter, slots } | null
  const { isChapterChecked, setChapterChecked } = useChapterChecks();
  const index = useMemo(() => (plan ? buildBookIndex(plan) : {}), [plan]);

  // Per book: each chapter -> "read" | "partial" | "unread"
  const stats = useMemo(() => {
    const out = {};
    for (const [name, total] of BOOKS) {
      const entry = index[name];
      const chapters = [];
      let read = 0;

      for (let ch = 1; ch <= total; ch++) {
        const slots = entry?.chapters.get(ch);
        if (!slots || slots.length === 0) {
          // Not in the plan, so the reader checks it off directly.
          const checked = isChapterChecked(name, ch);
          if (checked) read += 1;
          chapters.push({
            ch,
            state: checked ? "read" : "unscheduled",
            slots: [],
            done: checked ? 1 : 0,
          });
          continue;
        }
        // Several books are scheduled twice in the year (Psalms and Isaiah
        // both appear in two blocks), so a chapter can have more than one
        // slot. Reading it once counts — that's the question being asked.
        const done = slots.filter((s) => isComplete(s.dateKey, s.section)).length;
        const state = done > 0 ? "read" : "unread";
        if (done > 0) read += 1;
        chapters.push({ ch, state, slots, done, times: slots.length });
      }

      out[name] = {
        name,
        total,
        read,
        pct: total ? Math.round((read / total) * 100) : 0,
        chapters,
      };
    }
    return out;
  }, [index, isComplete, isChapterChecked]);

  const totals = useMemo(() => {
    const all = Object.values(stats);
    return {
      chaptersRead: all.reduce((s, b) => s + b.read, 0),
      chaptersTotal: all.reduce((s, b) => s + b.total, 0),
      booksDone: all.filter((b) => b.read === b.total).length,
      booksStarted: all.filter((b) => b.read > 0 && b.read < b.total).length,
    };
  }, [stats]);

  const keep = (b) =>
    filter === "all" ||
    (filter === "started" && b.read > 0) ||
    (filter === "done" && b.read === b.total);

  if (!plan) return <div className="books-empty"><p>Loading the plan…</p></div>;

  const pctAll = totals.chaptersTotal
    ? Math.round((totals.chaptersRead / totals.chaptersTotal) * 100)
    : 0;

  return (
    <section className="books">
      <header className="books-header">
        <div>
          <h2 className="books-title">The whole <em>Bible</em></h2>
          <p className="books-sub">
            Every chapter the 2026 plan covers, and how much of it you've read.
          </p>
        </div>
        <div className="books-totals">
          <div className="bt">
            <span className="bt-num">{totals.chaptersRead}</span>
            <span className="bt-key">of {totals.chaptersTotal} chapters</span>
          </div>
          <div className="bt">
            <span className="bt-num">{totals.booksDone}</span>
            <span className="bt-key">books finished</span>
          </div>
          <div className="bt">
            <span className="bt-num">{pctAll}%</span>
            <span className="bt-key">of the Bible</span>
          </div>
        </div>
      </header>

      <div className="books-filters">
        {[
          ["all", "All 66"],
          ["started", `Started (${totals.booksStarted + totals.booksDone})`],
          ["done", `Finished (${totals.booksDone})`],
        ].map(([k, label]) => (
          <button
            key={k}
            className={`books-filter ${filter === k ? "is-active" : ""}`}
            onClick={() => setFilter(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {TESTAMENTS.map(({ key, label, books }) => {
        const shown = books.map(([n]) => stats[n]).filter(keep);
        if (!shown.length) return null;
        return (
          <div key={key} className="books-group">
            <h3 className="books-group-title">
              <span>{label}</span>
              <span className="books-rule" aria-hidden="true" />
              <span className="books-group-meta">{shown.length} books</span>
            </h3>
            <div className="books-grid">
              {shown.map((b) => (
                <article
                  key={b.name}
                  className={`book ${b.read === b.total ? "is-done" : ""} ${b.total > 40 ? "is-wide" : ""}`}
                >
                  <div className="book-head">
                    <h4 className="book-name">{b.name}</h4>
                    <span className="book-count">
                      {b.read}<span className="book-slash">/</span>{b.total}
                    </span>
                  </div>

                  <div className="book-chapters">
                    {b.chapters.map((c) => (
                      <button
                        key={c.ch}
                        type="button"
                        className={`chip is-${c.state}`}
                        onClick={() =>
                          setEditing({ book: b.name, chapter: c.ch, slots: c.slots })
                        }
                        title={
                          c.slots.length
                            ? `${b.name} ${c.ch} — scheduled ${c.slots
                                .map((s) => s.dateKey)
                                .join(", ")}${c.done ? " (read)" : ""}`
                            : `${b.name} ${c.ch} — not in the plan${c.done ? " (read)" : ""}`
                        }
                        aria-label={`${b.name} ${c.ch}, ${
                          c.done ? "read" : "not read"
                        }${c.slots.length ? "" : ", not in the plan"}`}
                      />
                    ))}
                  </div>

                  <div className="book-bar" aria-hidden="true">
                    <span style={{ width: `${b.pct}%` }} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        );
      })}

      {editing && (
        <ChapterEditModal
          book={editing.book}
          chapter={editing.chapter}
          slots={editing.slots}
          plan={plan}
          isComplete={isComplete}
          onToggle={onToggle}
          checked={isChapterChecked(editing.book, editing.chapter)}
          onCheck={(on) => setChapterChecked(editing.book, editing.chapter, on)}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
