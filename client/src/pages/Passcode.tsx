import { FormEvent, useState } from "react";
import { ReceiptText } from "lucide-react";

export default function Passcode({ onUnlock }: { onUnlock: (code: string) => Promise<void> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^\d{4}$/.test(code)) return;
    setBusy(true);
    try {
      await onUnlock(code);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell login-shell">
      <main className="container content">
        <div className="brand login-brand"><span className="brand-mark"><ReceiptText size={21} strokeWidth={2.4} /></span><div><p className="eyebrow">日常小額記錄</p><h1>小額帳簿</h1></div></div>
        <form className="entry-form login-form" onSubmit={submit}>
          <h2>輸入密碼</h2>
          <p>請輸入 4 位數字密碼，先可以睇同改共用記錄。</p>
          <label>密碼<input className="passcode-input" inputMode="numeric" autoComplete="one-time-code" pattern="\d{4}" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))} required /></label>
          <button className="primary-button form-submit" type="submit" disabled={busy || code.length !== 4}>{busy ? "檢查中…" : "進入帳簿"}</button>
        </form>
      </main>
    </div>
  );
}
