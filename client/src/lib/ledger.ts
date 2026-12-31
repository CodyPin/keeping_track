export type Person = { id: string; name: string };
export type Entry = {
  id: string;
  personId: string;
  forPersonId?: string;
  amount: number;
  date: string;
  note: string;
};
export type Backup = { people: Person[]; entries: Entry[]; exportedAt: string };

export const PEOPLE_KEY = "ledger-people-v1";
export const ENTRIES_KEY = "ledger-entries-v1";
export const defaultPeople: Person[] = [
  { id: "person-wall", name: "牆" },
  { id: "person-shit", name: "屎" },
];

export type PersonRow = { id: string; name: string };
export type EntryRow = {
  id: string;
  person_id: string;
  for_person_id: string | null;
  amount: number | string;
  date: string;
  note: string;
};

export function readLocal<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function readLocalPeople(): Person[] {
  const saved = readLocal<Person[]>(PEOPLE_KEY, defaultPeople);
  const migrated = saved.map((person) => person.name === "第一位朋友" ? { ...person, name: "牆" } : person);
  const names = new Set(migrated.map((person) => person.name));
  return [
    ...migrated,
    ...(names.has("牆") ? [] : [defaultPeople[0]]),
    ...(names.has("屎") ? [] : [defaultPeople[1]]),
  ];
}

export function writeLocal(people: Person[], entries: Entry[]) {
  localStorage.setItem(PEOPLE_KEY, JSON.stringify(people));
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
}

export function personFromRow(row: PersonRow): Person {
  return { id: row.id, name: row.name };
}

export function entryFromRow(row: EntryRow): Entry {
  return {
    id: row.id,
    personId: row.person_id,
    forPersonId: row.for_person_id ?? undefined,
    amount: Number(row.amount),
    date: row.date,
    note: row.note,
  };
}

export function personToRow(person: Person): PersonRow {
  return { id: person.id, name: person.name };
}

export function entryToRow(entry: Entry): EntryRow {
  return {
    id: entry.id,
    person_id: entry.personId,
    for_person_id: entry.forPersonId ?? null,
    amount: entry.amount,
    date: entry.date,
    note: entry.note,
  };
}
