import { ObjectId } from "mongodb";
import { getCollections } from "./_lib/db.js";
import { authenticate } from "./_lib/auth.js";
import { ok, bad } from "./_lib/response.js";
import { BOOKS } from "../../src/lib/passages.js";

const CHAPTER_COUNTS = new Map(BOOKS);

// Kept apart from daily completions so these never affect days, streaks,
// the calendar or the leaderboard.
export const handler = async (event) => {
  if (event.httpMethod !== "POST") return bad(405, "Method not allowed");

  const session = authenticate(event);
  if (!session) return bad(401, "Not signed in");

  let body;
  try { body = JSON.parse(event.body || "{}") || {}; } catch { return bad(400, "Invalid JSON"); }

  const { book, chapter, complete } = body;
  const total = CHAPTER_COUNTS.get(book);
  if (!total) return bad(400, "Invalid book");
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > total) return bad(400, "Invalid chapter");
  if (typeof complete !== "boolean") return bad(400, "Invalid complete");

  const { chapterChecks } = await getCollections();
  const filter = { userId: new ObjectId(session.sub), book, chapter };
  if (complete) {
    await chapterChecks.updateOne(
      filter,
      { $setOnInsert: { completedAt: new Date() } },
      { upsert: true }
    );
  } else {
    await chapterChecks.deleteMany(filter);
  }
  return ok({ book, chapter, complete });
};
