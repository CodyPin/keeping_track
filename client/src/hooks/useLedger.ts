import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  defaultPeople,
  entryFromRow,
  entryToRow,
  personFromRow,
  personToRow,
  readLocal,
  readLocalPeople,
  writeLocal,
  ENTRIES_KEY,
  type Entry,
  type EntryRow,
  type Person,
  type PersonRow,
} from "@/lib/ledger";
import { getLedgerPasscode, setLedgerPasscode, supabase, supabaseConfigured } from "@/lib/supabase";

async function fetchRemote() {
  if (!supabase) throw new Error("Supabase is not configured");
  const [{ data: peopleRows, error: peopleError }, { data: entryRows, error: entriesError }] = await Promise.all([
    supabase.from("people").select("id,name"),
    supabase.from("entries").select("id,person_id,for_person_id,amount,date,note"),
  ]);
  if (peopleError) throw peopleError;
  if (entriesError) throw entriesError;
  return {
    people: ((peopleRows ?? []) as PersonRow[]).map(personFromRow),
    entries: ((entryRows ?? []) as EntryRow[]).map(entryFromRow),
  };
}

async function replaceRemote(people: Person[], entries: Entry[]) {
  if (!supabase) throw new Error("Supabase is not configured");
  const { error: deleteEntriesError } = await supabase.from("entries").delete().neq("id", "");
  if (deleteEntriesError) throw deleteEntriesError;
  const { error: deletePeopleError } = await supabase.from("people").delete().neq("id", "");
  if (deletePeopleError) throw deletePeopleError;
  if (people.length) {
    const { error } = await supabase.from("people").insert(people.map(personToRow));
    if (error) throw error;
  }
  if (entries.length) {
    const { error } = await supabase.from("entries").insert(entries.map(entryToRow));
    if (error) throw error;
  }
}

async function passcodeMatches(code: string) {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("verify_ledger_passcode", { code });
  if (error) throw error;
  return data === true;
}

export function useLedger() {
  const [people, setPeople] = useState<Person[]>(() => supabaseConfigured ? defaultPeople : readLocalPeople());
  const [entries, setEntries] = useState<Entry[]>(() => supabaseConfigured ? [] : readLocal(ENTRIES_KEY, []));
  const [unlocked, setUnlocked] = useState(!supabaseConfigured);
  const [loading, setLoading] = useState(supabaseConfigured);
  const booted = useRef(false);

  async function reload() {
    const remote = await fetchRemote();
    const nextPeople = remote.people.length ? remote.people : defaultPeople;
    setPeople(nextPeople);
    setEntries(remote.entries);
    writeLocal(nextPeople, remote.entries);
  }

  async function boot() {
    if (!supabase || booted.current) return;
    booted.current = true;
    setLoading(true);
    try {
      const remote = await fetchRemote();
      if (!remote.people.length && !remote.entries.length) {
        const localPeople = readLocalPeople();
        const localEntries = readLocal<Entry[]>(ENTRIES_KEY, []);
        await replaceRemote(localPeople, localEntries);
      }
      await reload();
      setUnlocked(true);
    } catch (error) {
      booted.current = false;
      setUnlocked(false);
      setLedgerPasscode("");
      toast.error(error instanceof Error ? error.message : "未能讀取雲端帳簿");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!supabase) return;
    const saved = getLedgerPasscode();
    if (!/^\d{4}$/.test(saved)) {
      setLoading(false);
      return;
    }
    void passcodeMatches(saved).then((ok) => {
      if (ok) void boot();
      else {
        setLedgerPasscode("");
        setLoading(false);
      }
    }).catch(() => {
      setLedgerPasscode("");
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!supabase || !unlocked) return;
    // shortcut: poll instead of realtime, because realtime cannot send the passcode header
    const timer = window.setInterval(() => { void reload().catch(() => undefined); }, 4000);
    const onFocus = () => { void reload().catch(() => undefined); };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [unlocked]);

  async function unlock(code: string) {
    try {
      if (!(await passcodeMatches(code))) {
        toast.error("密碼不正確");
        return;
      }
      setLedgerPasscode(code);
      await boot();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "未能檢查密碼");
    }
  }

  async function persistPeople(next: Person[]) {
    setPeople(next);
    writeLocal(next, entries);
    if (!supabase) return;
    const { error } = await supabase.from("people").upsert(next.map(personToRow));
    if (error) {
      toast.error("未能儲存人物");
      await reload().catch(() => undefined);
    }
  }

  async function persistEntries(next: Entry[]) {
    setEntries(next);
    writeLocal(people, next);
    if (!supabase) return;
    const { error } = await supabase.from("entries").upsert(next.map(entryToRow));
    if (error) {
      toast.error("未能儲存交易");
      await reload().catch(() => undefined);
    }
  }

  async function removeEntry(id: string) {
    const next = entries.filter((entry) => entry.id !== id);
    setEntries(next);
    writeLocal(people, next);
    if (!supabase) return;
    const { error } = await supabase.from("entries").delete().eq("id", id);
    if (error) {
      toast.error("未能刪除交易");
      await reload().catch(() => undefined);
    }
  }

  async function replaceAll(nextPeople: Person[], nextEntries: Entry[]) {
    setPeople(nextPeople);
    setEntries(nextEntries);
    writeLocal(nextPeople, nextEntries);
    if (!supabase) return;
    try {
      await replaceRemote(nextPeople, nextEntries);
    } catch {
      toast.error("未能匯入雲端帳簿");
      await reload().catch(() => undefined);
    }
  }

  return {
    people,
    entries,
    loading,
    needsPasscode: supabaseConfigured && !loading && !unlocked,
    unlock,
    persistPeople,
    persistEntries,
    removeEntry,
    replaceAll,
  };
}
