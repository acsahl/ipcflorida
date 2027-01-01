import { ObjectId } from "mongodb";
import { getCollections } from "./_lib/db.js";
import { authenticate } from "./_lib/auth.js";
import { ok, bad } from "./_lib/response.js";

// Chapters the reader checked off that aren't in the daily plan.
export const handler = async (event) => {
  const session = authenticate(event);
  if (!session) return bad(401, "Not signed in");

  const { chapterChecks } = await getCollections();
  const docs = await chapterChecks
    .find({ userId: new ObjectId(session.sub) }, { projection: { book: 1, chapter: 1, _id: 0 } })
    .toArray();

  return ok({ chapters: docs });
};
