import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { toast } from "sonner";
import {
  ArchiveRestore,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  ReceiptText,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

type Person = { id: string; name: string };
type Entry = {
  id: string;
  personId: string;
  forPersonId?: string;
  amount: number;
  date: string;
  note: string;
};
type Backup = { people: Person[]; entries: Entry[]; exportedAt: string };

const PEOPLE_KEY = "ledger-people-v1";
const ENTRIES_KEY = "ledger-entries-v1";
const defaultPeople: Person[] = [
  { id: "person-wall", name: "牆" },
  { id: "person-shit", name: "屎" },
];

function read<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readPeople(): Person[] {
  const saved = read<Person[]>(PEOPLE_KEY, defaultPeople);
  const migrated = saved.map((person) => person.name === "第一位朋友" ? { ...person, name: "牆" } : person);
  const names = new Set(migrated.map((person) => person.name));
  return [
    ...migrated,
    ...(names.has("牆") ? [] : [defaultPeople[0]]),
    ...(names.has("屎") ? [] : [defaultPeople[1]]),
  ];
}

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong" }).format(new Date());
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-HK", { month: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function money(value: number) {
  return new Intl.NumberFormat("zh-HK", { style: "currency", currency: "HKD", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
}

export default function Home() {
  const [people, setPeople] = useState<Person[]>(readPeople);
  const [entries, setEntries] = useState<Entry[]>(() => read(ENTRIES_KEY, []));
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [personName, setPersonName] = useState("");
  const [selectedPerson, setSelectedPerson] = useState("");
  const [selectedForPerson, setSelectedForPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const personMap = new Map(people.map((person) => [person.id, person.name]));
  const totals = useMemo(() => people.map((person) => ({ ...person, total: entries.filter((entry) => entry.personId === person.id).reduce((sum, entry) => sum + entry.amount, 0) })).sort((a, b) => b.total - a.total), [people, entries]);
  const sortedEntries = useMemo(() => [...entries].sort((a, b) => b.date.localeCompare(a.date)), [entries]);
  const grandTotal = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const settlements = useMemo(() => {
    const results: { from: Person; to: Person; amount: number }[] = [];
    people.forEach((left, leftIndex) => people.slice(leftIndex + 1).forEach((right) => {
      const leftPaidForRight = entries.filter((entry) => entry.personId === left.id && entry.forPersonId === right.id).reduce((sum, entry) => sum + entry.amount, 0);
      const rightPaidForLeft = entries.filter((entry) => entry.personId === right.id && entry.forPersonId === left.id).reduce((sum, entry) => sum + entry.amount, 0);
      const net = leftPaidForRight - rightPaidForLeft;
      if (net > 0) results.push({ from: right, to: left, amount: net });
      if (net < 0) results.push({ from: left, to: right, amount: Math.abs(net) });
    }));
    return results;
  }, [people, entries]);

  function persistPeople(next: Person[]) { setPeople(next); localStorage.setItem(PEOPLE_KEY, JSON.stringify(next)); }
  function persistEntries(next: Entry[]) { setEntries(next); localStorage.setItem(ENTRIES_KEY, JSON.stringify(next)); }
  function resetForm() { setSelectedPerson(people[0]?.id ?? ""); setSelectedForPerson(people[1]?.id ?? ""); setAmount(""); setDate(today()); setNote(""); setEditing(null); }
  function openForm(entry?: Entry) {
    if (entry) { setEditing(entry); setSelectedPerson(entry.personId); setSelectedForPerson(entry.forPersonId ?? ""); setAmount(String(entry.amount)); setDate(entry.date); setNote(entry.note); }
    else resetForm();
    setIsFormOpen(true);
  }
  function saveEntry(event: FormEvent) {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!selectedPerson || !selectedForPerson || selectedPerson === selectedForPerson || !Number.isFinite(numericAmount) || numericAmount <= 0 || !date || !note.trim()) { toast.error("請填妥付款人、對象、金額、日期和內容"); return; }
    const next: Entry = { id: editing?.id ?? crypto.randomUUID(), personId: selectedPerson, forPersonId: selectedForPerson, amount: numericAmount, date, note: note.trim() };
    persistEntries(editing ? entries.map((item) => item.id === editing.id ? next : item) : [next, ...entries]);
    setIsFormOpen(false); resetForm(); toast.success(editing ? "交易已更新" : "已記低一筆交易");
  }
  function addPerson() {
    const name = personName.trim();
    if (!name) return;
    const person = { id: crypto.randomUUID(), name };
    persistPeople([...people, person]); setPersonName(""); toast.success(`已加入「${name}」`);
  }
  function renamePerson(person: Person) {
    const name = window.prompt("修改人物名稱", person.name)?.trim();
    if (name && name !== person.name) persistPeople(people.map((item) => item.id === person.id ? { ...item, name } : item));
  }
  function deleteEntry(entry: Entry) {
    if (!window.confirm("確定要刪除這筆交易嗎？刪除後無法復原。")) return;
    persistEntries(entries.filter((item) => item.id !== entry.id)); toast.success("交易已刪除");
  }
  function exportBackup() {
    const backup: Backup = { people, entries, exportedAt: new Date().toISOString() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = `小額帳簿備份-${today()}.json`; link.click(); URL.revokeObjectURL(url); toast.success("備份檔已下載");
  }
  function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const backup = JSON.parse(String(reader.result)) as Backup;
        if (!Array.isArray(backup.people) || !Array.isArray(backup.entries)) throw new Error();
        if (!window.confirm("匯入會取代目前的資料，確定繼續嗎？")) return;
        persistPeople(backup.people.length ? backup.people : defaultPeople); persistEntries(backup.entries); toast.success("備份已匯入");
      } catch { toast.error("備份檔格式不正確"); }
      event.target.value = "";
    };
    reader.readAsText(file);
  }

  return (
    <div className="app-shell">
      <header className="topbar container"><div className="brand"><span className="brand-mark"><ReceiptText size={21} strokeWidth={2.4} /></span><div><p className="eyebrow">日常小額記錄</p><h1>小額帳簿</h1></div></div><div className="backup-actions"><button className="icon-button" onClick={exportBackup} title="匯出備份"><Download size={18} /></button><button className="icon-button" onClick={() => fileInput.current?.click()} title="匯入備份"><ArchiveRestore size={18} /></button><input ref={fileInput} type="file" accept="application/json" hidden onChange={importBackup} /></div></header>
      <main className="container content">
        <section className="welcome-row"><div><p className="eyebrow">{new Intl.DateTimeFormat("zh-HK", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</p><h2>今日記低咗未？</h2></div><div className="grand-total"><span>全部付款</span><strong>{money(grandTotal)}</strong></div></section>
        <section className="section-block"><div className="section-heading"><div><p className="eyebrow">按人物</p><h3>付款總額</h3></div><span className="count-pill"><UsersRound size={15} /> {people.length} 人</span></div><div className="people-list">{totals.map((person) => <div className="person-card" key={person.id}><div className="avatar"><UserRound size={18} /></div><div className="person-info"><strong>{person.name}</strong><span>{entries.filter((entry) => entry.personId === person.id).length} 筆記錄</span></div><strong className="person-total">{money(person.total)}</strong><button className="tiny-button" onClick={() => renamePerson(person)} title="修改人物名稱"><Pencil size={14} /></button></div>)}<div className="add-person"><input value={personName} onChange={(e) => setPersonName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addPerson()} placeholder="新增人物名稱" /><button onClick={addPerson}><Plus size={17} /> 加入人物</button></div></div></section>
        <section className="section-block entries-section"><div className="section-heading"><div><p className="eyebrow">最近記錄</p><h3>交易明細</h3></div>{entries.length > 0 && <span className="count-pill">共 {entries.length} 筆</span>}</div>{sortedEntries.length === 0 ? <div className="empty-state"><span className="empty-icon"><ReceiptText size={26} /></span><strong>未有交易</strong><p>記低第一筆日常帳項吧。</p><button className="primary-button" onClick={() => openForm()}><Plus size={18} /> 記低一筆</button></div> : <div className="entry-list">{sortedEntries.map((entry) => <article className="entry-row" key={entry.id}><div className="entry-date"><span>{formatDate(entry.date)}</span><small>{entry.date.slice(0, 4)}</small></div><div className="entry-detail"><strong>{entry.note}</strong><span>{personMap.get(entry.personId) ?? "未命名"}{entry.forPersonId ? ` 代 ${personMap.get(entry.forPersonId) ?? "未命名"}` : " · 未指定對象"}</span></div><strong className="entry-amount">{money(entry.amount)}</strong><div className="entry-actions"><button className="tiny-button" onClick={() => openForm(entry)} title="編輯"><Pencil size={15} /></button><button className="tiny-button danger" onClick={() => deleteEntry(entry)} title="刪除"><Trash2 size={15} /></button></div></article>)}</div>}</section>
        <section className="section-block settlement-section"><div className="section-heading"><div><p className="eyebrow">最後結算</p><h3>目前差額</h3></div><span className="count-pill">只顯示淨額</span></div>{settlements.length === 0 ? <div className="settled-card"><CheckCircle2 size={22} /><div><strong>目前已結清</strong><span>有對象的交易暫時沒有差額。</span></div></div> : <div className="settlement-list">{settlements.map((item) => <div className="settlement-card" key={`${item.from.id}-${item.to.id}`}><div className="settlement-icon">$</div><div><strong>{item.from.name} 要俾 {item.to.name}</strong><span>由雙方代付款互相抵銷後計算</span></div><strong className="settlement-amount">{money(item.amount)}</strong></div>)}</div>}</section>
      </main>
      <button className="floating-add" onClick={() => openForm()}><Plus size={22} /> <span>記低一筆</span></button>
      {isFormOpen && <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setIsFormOpen(false)}><section className="modal-card" role="dialog" aria-modal="true"><div className="modal-header"><div><p className="eyebrow">{editing ? "修改記錄" : "新增記錄"}</p><h2>{editing ? "改一改帳項" : "記低一筆"}</h2></div><button className="icon-button" onClick={() => setIsFormOpen(false)}><X size={20} /></button></div><form onSubmit={saveEntry} className="entry-form"><label>付款人<select value={selectedPerson} onChange={(e) => setSelectedPerson(e.target.value)}>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label>代邊個俾錢？<select value={selectedForPerson} onChange={(e) => setSelectedForPerson(e.target.value)}>{people.filter((person) => person.id !== selectedPerson).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label>金額 <span className="label-hint">HKD</span><div className="amount-input"><span>$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" /></div></label><label>日期<div className="date-input"><CalendarDays size={17} /><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div></label><label>內容<input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如：午餐、車費、買日用品" /></label><button className="primary-button form-submit" type="submit">{editing ? "儲存修改" : "儲存記錄"}<ChevronRight size={18} /></button></form></section></div>}
    </div>
  );
}
