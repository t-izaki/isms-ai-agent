import type { LedgerState } from "./types";
import { emptyLedger, normalizeLedger } from "./operations";

export const LEDGER_STORAGE_KEY = "isms.ledger.v1";

export function loadLedgerFromStorage(): LedgerState {
  if (typeof window === "undefined") return emptyLedger();
  try {
    const raw = window.localStorage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) return emptyLedger();
    return normalizeLedger(JSON.parse(raw) as unknown);
  } catch {
    return emptyLedger();
  }
}

export function saveLedgerToStorage(ledger: LedgerState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(ledger));
  } catch {
    // 容量超過などは握りつぶす（UIはメモリ上のまま）
  }
}
