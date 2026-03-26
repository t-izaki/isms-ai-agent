import { riskLevel } from "@/lib/risk-level";

import type {
  Asset,
  AssetClassification,
  AssetInput,
  AssetKind,
  AssetRiskLink,
  AssetUpdate,
  LedgerState,
  Risk,
  RiskInput,
  RiskUpdate,
} from "./types";
import { ASSET_CLASSIFICATIONS, ASSET_KINDS } from "./types";

const ASSET_KIND_SET = new Set<string>(ASSET_KINDS);
const ASSET_CLASSIFICATION_SET = new Set<string>(ASSET_CLASSIFICATIONS);

export function isAssetKind(value: string): value is AssetKind {
  return ASSET_KIND_SET.has(value);
}

export function isAssetClassification(value: string): value is AssetClassification {
  return ASSET_CLASSIFICATION_SET.has(value);
}

function parseAssetClassification(raw: string): AssetClassification {
  const t = raw.trim();
  if (!isAssetClassification(t)) {
    throw new Error(
      `資産の分類は次のいずれかである必要があります: ${ASSET_CLASSIFICATIONS.join("、")}`
    );
  }
  return t;
}

function parseAssetKind(raw: string): AssetKind {
  const t = raw.trim();
  if (!isAssetKind(t)) {
    throw new Error(
      `資産の種別は次のいずれかである必要があります: ${ASSET_KINDS.join("、")}`
    );
  }
  return t;
}

export function emptyLedger(): LedgerState {
  return { assets: [], risks: [], links: [] };
}

function clamp14(n: number): number {
  return Math.min(4, Math.max(1, Math.round(n)));
}

function parseLikelihoodImpact(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return clamp14(raw);
  if (typeof raw === "string" && raw.trim() !== "") {
    const n = Number.parseInt(raw.trim(), 10);
    if (Number.isFinite(n)) return clamp14(n);
  }
  return 1;
}

function normalizeRiskRecord(raw: Record<string, unknown>): Risk {
  const id = typeof raw.id === "string" ? raw.id : crypto.randomUUID();
  const title =
    typeof raw.title === "string" && raw.title.trim() !== ""
      ? raw.title.trim()
      : "（無題）";
  const likelihood = parseLikelihoodImpact(raw.likelihood);
  const impact = parseLikelihoodImpact(raw.impact);
  const treatment =
    typeof raw.treatment === "string" && raw.treatment.trim() !== ""
      ? raw.treatment.trim()
      : undefined;
  const owner =
    typeof raw.owner === "string" && raw.owner.trim() !== ""
      ? raw.owner.trim()
      : undefined;
  const createdAt =
    typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString();
  const updatedAt =
    typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString();

  return {
    id,
    title,
    likelihood,
    impact,
    treatment,
    owner,
    createdAt,
    updatedAt,
  };
}

function normalizeAssetRecord(raw: Record<string, unknown>): Asset {
  const id = typeof raw.id === "string" ? raw.id : crypto.randomUUID();
  const name =
    typeof raw.name === "string" && raw.name.trim() !== ""
      ? raw.name.trim()
      : "（無題）";
  let assetType: Asset["assetType"] | undefined;
  if (typeof raw.assetType === "string" && raw.assetType.trim() !== "") {
    const t = raw.assetType.trim();
    assetType = isAssetKind(t) ? t : undefined;
  }
  const owner =
    typeof raw.owner === "string" && raw.owner.trim() !== ""
      ? raw.owner.trim()
      : undefined;
  let classification: AssetClassification | undefined;
  if (typeof raw.classification === "string" && raw.classification.trim() !== "") {
    const c = raw.classification.trim();
    if (isAssetClassification(c)) classification = c;
  }
  const location =
    typeof raw.location === "string" && raw.location.trim() !== ""
      ? raw.location.trim()
      : undefined;
  const description =
    typeof raw.description === "string" && raw.description.trim() !== ""
      ? raw.description.trim()
      : undefined;
  const createdAt =
    typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString();
  const updatedAt =
    typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString();

  return {
    id,
    name,
    assetType,
    owner,
    classification,
    location,
    description,
    createdAt,
    updatedAt,
  };
}

function strOrClear(v: string | null | undefined): string | undefined {
  if (v === undefined) return undefined;
  if (v === null) return undefined;
  const t = v.trim();
  return t === "" ? undefined : t;
}

function linkKey(assetId: string, riskId: string): string {
  return `${assetId}\0${riskId}`;
}

export function listAssets(ledger: LedgerState, search?: string): Asset[] {
  const assets = ledger.assets;
  if (!search?.trim()) {
    return [...assets].sort((a, b) => a.name.localeCompare(b.name, "ja"));
  }
  const q = search.trim().toLowerCase();
  return assets
    .filter((a) => {
      const hay = [a.name, a.description, a.assetType, a.owner, a.location, a.classification]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

export function getAsset(ledger: LedgerState, id: string): Asset | null {
  return ledger.assets.find((a) => a.id === id) ?? null;
}

export function registerAsset(ledger: LedgerState, input: AssetInput): Asset {
  const now = new Date().toISOString();
  const asset: Asset = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    assetType: input.assetType,
    owner: input.owner?.trim() || undefined,
    classification:
      input.classification !== undefined
        ? parseAssetClassification(input.classification)
        : undefined,
    location: input.location?.trim() || undefined,
    description: input.description?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  ledger.assets.push(asset);
  return asset;
}

export function updateAsset(
  ledger: LedgerState,
  id: string,
  patch: AssetUpdate
): Asset | null {
  const assets = ledger.assets;
  const i = assets.findIndex((a) => a.id === id);
  if (i === -1) return null;
  const cur = assets[i];
  let nextAssetType = cur.assetType;
  if (patch.assetType !== undefined) {
    if (patch.assetType === null || patch.assetType.trim() === "") {
      nextAssetType = undefined;
    } else {
      nextAssetType = parseAssetKind(patch.assetType);
    }
  }

  const next: Asset = {
    id: cur.id,
    name: patch.name !== undefined ? patch.name.trim() : cur.name,
    assetType: nextAssetType,
    owner: patch.owner !== undefined ? strOrClear(patch.owner) : cur.owner,
    classification:
      patch.classification !== undefined
        ? patch.classification === null
          ? undefined
          : patch.classification
        : cur.classification,
    location: patch.location !== undefined ? strOrClear(patch.location) : cur.location,
    description:
      patch.description !== undefined ? strOrClear(patch.description) : cur.description,
    createdAt: cur.createdAt,
    updatedAt: new Date().toISOString(),
  };
  assets[i] = next;
  return next;
}

export function deleteAsset(ledger: LedgerState, id: string): { deleted: boolean } {
  const assets = ledger.assets;
  const next = assets.filter((a) => a.id !== id);
  if (next.length === assets.length) return { deleted: false };
  ledger.assets = next;
  removeAllLinksForAsset(ledger, id);
  return { deleted: true };
}

export function listRisks(ledger: LedgerState, search?: string): Risk[] {
  const risks = ledger.risks;
  if (!search?.trim()) {
    return [...risks].sort((a, b) => a.title.localeCompare(b.title, "ja"));
  }
  const q = search.trim().toLowerCase();
  return [...risks]
    .filter((r) => {
      const level = String(riskLevel(r));
      const hay = [r.title, level, r.treatment, r.owner]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => a.title.localeCompare(b.title, "ja"));
}

export function getRisk(ledger: LedgerState, id: string): Risk | null {
  const raw = ledger.risks.find((r) => r.id === id);
  return raw ? normalizeRiskRecord(raw as unknown as Record<string, unknown>) : null;
}

export function registerRisk(ledger: LedgerState, input: RiskInput): Risk {
  const now = new Date().toISOString();
  const likelihood = clamp14(input.likelihood);
  const impact = clamp14(input.impact);
  const risk: Risk = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    likelihood,
    impact,
    treatment: input.treatment?.trim() || undefined,
    owner: input.owner?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  ledger.risks.push(risk);
  return risk;
}

export function updateRisk(
  ledger: LedgerState,
  id: string,
  patch: RiskUpdate
): Risk | null {
  const risks = ledger.risks;
  const i = risks.findIndex((r) => r.id === id);
  if (i === -1) return null;
  const cur = normalizeRiskRecord(risks[i] as unknown as Record<string, unknown>);
  const likelihood =
    patch.likelihood !== undefined ? clamp14(patch.likelihood) : cur.likelihood;
  const impact = patch.impact !== undefined ? clamp14(patch.impact) : cur.impact;
  const next: Risk = {
    id: cur.id,
    title: patch.title !== undefined ? patch.title.trim() : cur.title,
    likelihood,
    impact,
    treatment:
      patch.treatment !== undefined ? strOrClear(patch.treatment) : cur.treatment,
    owner: patch.owner !== undefined ? strOrClear(patch.owner) : cur.owner,
    createdAt: cur.createdAt,
    updatedAt: new Date().toISOString(),
  };
  risks[i] = next;
  return next;
}

export function deleteRisk(ledger: LedgerState, id: string): { deleted: boolean } {
  const risks = ledger.risks;
  const next = risks.filter((r) => r.id !== id);
  if (next.length === risks.length) return { deleted: false };
  ledger.risks = next;
  removeAllLinksForRisk(ledger, id);
  return { deleted: true };
}

export function listLinks(ledger: LedgerState): AssetRiskLink[] {
  return [...ledger.links];
}

export function getRiskIdsForAsset(ledger: LedgerState, assetId: string): string[] {
  return [
    ...new Set(ledger.links.filter((l) => l.assetId === assetId).map((l) => l.riskId)),
  ];
}

export function getAssetIdsForRisk(ledger: LedgerState, riskId: string): string[] {
  return [
    ...new Set(ledger.links.filter((l) => l.riskId === riskId).map((l) => l.assetId)),
  ];
}

export function linkAssetRisk(
  ledger: LedgerState,
  assetId: string,
  riskId: string
): { ok: true; message: string; alreadyLinked: boolean } {
  const links = ledger.links;
  const k = linkKey(assetId, riskId);
  if (links.some((l) => linkKey(l.assetId, l.riskId) === k)) {
    return { ok: true as const, message: "すでに紐づいています。", alreadyLinked: true };
  }
  links.push({ assetId, riskId });
  return { ok: true as const, message: "資産とリスクを紐づけました。", alreadyLinked: false };
}

export function unlinkAssetRisk(
  ledger: LedgerState,
  assetId: string,
  riskId: string
): { ok: true; removed: boolean; message: string } {
  const links = ledger.links;
  const k = linkKey(assetId, riskId);
  const next = links.filter((l) => linkKey(l.assetId, l.riskId) !== k);
  if (next.length === links.length) {
    return {
      ok: true as const,
      removed: false,
      message: "該当する紐づけはありませんでした。",
    };
  }
  ledger.links = next;
  return { ok: true as const, removed: true, message: "紐づけを解除しました。" };
}

export function removeAllLinksForAsset(ledger: LedgerState, assetId: string): void {
  const next = ledger.links.filter((l) => l.assetId !== assetId);
  if (next.length !== ledger.links.length) ledger.links = next;
}

export function removeAllLinksForRisk(ledger: LedgerState, riskId: string): void {
  const next = ledger.links.filter((l) => l.riskId !== riskId);
  if (next.length !== ledger.links.length) ledger.links = next;
}

/** クライアント・サーバ両方で台帳JSONを正規化する */
export function normalizeLedger(raw: unknown): LedgerState {
  if (!raw || typeof raw !== "object") return emptyLedger();
  const o = raw as Record<string, unknown>;
  const assetsIn = o.assets;
  const risksIn = o.risks;
  const linksIn = o.links;

  const assets: Asset[] = Array.isArray(assetsIn)
    ? (assetsIn as unknown[])
        .filter((a) => a && typeof a === "object")
        .map((item) => normalizeAssetRecord(item as Record<string, unknown>))
    : [];
  const risks: Risk[] = Array.isArray(risksIn)
    ? (risksIn as unknown[]).map((item) =>
        normalizeRiskRecord(item as Record<string, unknown>)
      )
    : [];
  const links: AssetRiskLink[] = Array.isArray(linksIn)
    ? (linksIn as AssetRiskLink[]).filter(
        (l) => l && typeof l.assetId === "string" && typeof l.riskId === "string"
      )
    : [];

  return { assets, risks, links };
}

export function cloneLedger(ledger: LedgerState): LedgerState {
  return {
    assets: [...ledger.assets],
    risks: [...ledger.risks],
    links: [...ledger.links],
  };
}
