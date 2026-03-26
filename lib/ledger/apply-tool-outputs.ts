import { getToolName, isToolUIPart, type UIMessage } from "ai";

import {
  cloneLedger,
  deleteAsset,
  deleteRisk,
  getAsset,
  getRisk,
  linkAssetRisk,
  unlinkAssetRisk,
} from "./operations";
import type { Asset, LedgerState, Risk } from "./types";

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object";
}

/**
 * チャット応答のツール実行結果を順に台帳へ反映する（送信時点の台帳を複製してから適用）。
 */
export function applyAssistantToolOutputsToLedger(
  base: LedgerState,
  message: UIMessage
): LedgerState {
  const ledger = cloneLedger(base);

  for (const part of message.parts) {
    if (!isToolUIPart(part)) continue;
    if (part.state !== "output-available") continue;
    if ("preliminary" in part && part.preliminary) continue;

    const toolName = getToolName(part);
    const output = part.output;

    switch (toolName) {
      case "listAssets":
      case "getAsset":
      case "listRisks":
      case "getRisk":
      case "listLinksForAsset":
      case "listLinksForRisk":
      case "listAllAssetRiskLinks":
        break;

      case "registerAsset": {
        if (!isRecord(output) || output.ok !== true) break;
        const asset = output.asset as Asset | undefined;
        if (!asset?.id) break;
        if (!getAsset(ledger, asset.id)) {
          ledger.assets.push(asset);
        }
        break;
      }
      case "updateAsset": {
        if (!isRecord(output) || output.ok !== true) break;
        const asset = output.asset as Asset | undefined;
        if (!asset?.id) break;
        const i = ledger.assets.findIndex((a) => a.id === asset.id);
        if (i === -1) ledger.assets.push(asset);
        else ledger.assets[i] = asset;
        break;
      }
      case "deleteAsset": {
        if (!isRecord(output) || output.ok !== true) break;
        const id = output.id as string | undefined;
        if (!id) break;
        deleteAsset(ledger, id);
        break;
      }

      case "registerRisk": {
        if (!isRecord(output) || output.ok !== true) break;
        const risk = output.risk as (Risk & { riskLevel?: number }) | undefined;
        if (!risk?.id) break;
        const { riskLevel: _unused, ...rest } = risk;
        void _unused;
        if (!getRisk(ledger, rest.id)) {
          ledger.risks.push(rest);
        }
        break;
      }
      case "updateRisk": {
        if (!isRecord(output) || output.ok !== true) break;
        const risk = output.risk as (Risk & { riskLevel?: number }) | undefined;
        if (!risk?.id) break;
        const { riskLevel: _unused, ...rest } = risk;
        void _unused;
        const i = ledger.risks.findIndex((r) => r.id === rest.id);
        if (i === -1) ledger.risks.push(rest);
        else ledger.risks[i] = rest;
        break;
      }
      case "deleteRisk": {
        if (!isRecord(output) || output.ok !== true) break;
        const id = output.id as string | undefined;
        if (!id) break;
        deleteRisk(ledger, id);
        break;
      }

      case "linkAssetRisk": {
        if (!isRecord(output) || output.ok !== true) break;
        if (output.alreadyLinked === true) break;
        const assetId = output.assetId as string | undefined;
        const riskId = output.riskId as string | undefined;
        if (!assetId || !riskId) break;
        linkAssetRisk(ledger, assetId, riskId);
        break;
      }
      case "unlinkAssetRisk": {
        if (!isRecord(output) || output.ok !== true) break;
        if (output.removed !== true) break;
        const assetId = output.assetId as string | undefined;
        const riskId = output.riskId as string | undefined;
        if (!assetId || !riskId) break;
        unlinkAssetRisk(ledger, assetId, riskId);
        break;
      }
      default:
        break;
    }
  }

  return ledger;
}
