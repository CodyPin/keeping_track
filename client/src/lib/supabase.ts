import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const PASSCODE_KEY = "ledger-passcode";

let passcode = "";
try {
  passcode = sessionStorage.getItem(PASSCODE_KEY) ?? "";
} catch {
  passcode = "";
}

export const supabaseConfigured = Boolean(url && publishableKey);

export function getLedgerPasscode() {
  return passcode;
}

export function setLedgerPasscode(next: string) {
  passcode = next;
  try {
    if (next) sessionStorage.setItem(PASSCODE_KEY, next);
    else sessionStorage.removeItem(PASSCODE_KEY);
  } catch {
    /* sessionStorage unavailable */
  }
}

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url, publishableKey, {
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (passcode) headers.set("x-ledger-passcode", passcode);
          return fetch(input, { ...init, headers });
        },
      },
    })
  : null;
