import {
  getAsset,
  getRisk,
  getAssetIdsForRisk,
  getRiskIdsForAsset,
  listLinks,
} from "@/lib/ledger/operations";
import type { LedgerState } from "@/lib/ledger/types";

export type NetworkNodeKind = "asset" | "risk";

export type NetworkNode = {
  id: string;
  kind: NetworkNodeKind;
  label: string;
};

export type NetworkEdge = {
  assetId: string;
  riskId: string;
};

export type NetworkPayload = {
  focus: { kind: NetworkNodeKind; id: string; label: string };
  nodes: NetworkNode[];
  edges: NetworkEdge[];
};

/**
 * フォーカス資産を中心に、1-hop のリスクと 2-hop の他資産まで含めた部分グラフ。
 */
export function getNetworkForAsset(
  assetId: string,
  ledger: LedgerState
): NetworkPayload | null {
  const asset = getAsset(ledger, assetId);
  if (!asset) return null;

  const riskIds = getRiskIdsForAsset(ledger, assetId);
  const otherAssetIds = new Set<string>();
  for (const rid of riskIds) {
    const aids = getAssetIdsForRisk(ledger, rid);
    for (const aid of aids) {
      if (aid !== assetId) otherAssetIds.add(aid);
    }
  }

  const nodeMap = new Map<string, NetworkNode>();
  nodeMap.set(asset.id, { id: asset.id, kind: "asset", label: asset.name });

  for (const rid of riskIds) {
    const r = getRisk(ledger, rid);
    if (r) nodeMap.set(r.id, { id: r.id, kind: "risk", label: r.title });
  }
  for (const aid of otherAssetIds) {
    const a = getAsset(ledger, aid);
    if (a) nodeMap.set(a.id, { id: a.id, kind: "asset", label: a.name });
  }

  const nodeIds = new Set(nodeMap.keys());
  const allLinks = listLinks(ledger);
  const edges: NetworkEdge[] = [];
  for (const l of allLinks) {
    if (nodeIds.has(l.assetId) && nodeIds.has(l.riskId)) {
      edges.push({ assetId: l.assetId, riskId: l.riskId });
    }
  }

  return {
    focus: { kind: "asset", id: asset.id, label: asset.name },
    nodes: [...nodeMap.values()],
    edges,
  };
}

/**
 * フォーカスリスクを中心に、1-hop の資産と 2-hop の他リスクまで含めた部分グラフ。
 */
export function getNetworkForRisk(
  riskId: string,
  ledger: LedgerState
): NetworkPayload | null {
  const risk = getRisk(ledger, riskId);
  if (!risk) return null;

  const assetIds = getAssetIdsForRisk(ledger, riskId);
  const otherRiskIds = new Set<string>();
  for (const aid of assetIds) {
    const rids = getRiskIdsForAsset(ledger, aid);
    for (const rid of rids) {
      if (rid !== riskId) otherRiskIds.add(rid);
    }
  }

  const nodeMap = new Map<string, NetworkNode>();
  nodeMap.set(risk.id, { id: risk.id, kind: "risk", label: risk.title });

  for (const aid of assetIds) {
    const a = getAsset(ledger, aid);
    if (a) nodeMap.set(a.id, { id: a.id, kind: "asset", label: a.name });
  }
  for (const rid of otherRiskIds) {
    const r = getRisk(ledger, rid);
    if (r) nodeMap.set(r.id, { id: r.id, kind: "risk", label: r.title });
  }

  const nodeIds = new Set(nodeMap.keys());
  const allLinks = listLinks(ledger);
  const edges: NetworkEdge[] = [];
  for (const l of allLinks) {
    if (nodeIds.has(l.assetId) && nodeIds.has(l.riskId)) {
      edges.push({ assetId: l.assetId, riskId: l.riskId });
    }
  }

  return {
    focus: { kind: "risk", id: risk.id, label: risk.title },
    nodes: [...nodeMap.values()],
    edges,
  };
}
