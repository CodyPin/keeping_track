import { describe, expect, it } from "vitest";
import { entryFromRow, entryToRow } from "./ledger";

describe("ledger row mapping", () => {
  it("keeps an entry intact across the Supabase column names", () => {
    const entry = { id: "e1", personId: "person-wall", forPersonId: "person-shit", amount: 30, date: "2026-12-31", note: "午餐" };
    expect(entryFromRow(entryToRow(entry))).toEqual(entry);
  });

  it("reads numeric amounts that Postgres returns as strings", () => {
    expect(entryFromRow({ id: "e1", person_id: "person-wall", for_person_id: null, amount: "12.5", date: "2026-12-31", note: "車費" }).amount).toBe(12.5);
  });
});
