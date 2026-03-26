import { tool } from "ai";
import { z } from "zod";

import {
  getAsset,
  getAssetIdsForRisk,
  getRisk,
  getRiskIdsForAsset,
  linkAssetRisk,
  listLinks,
  unlinkAssetRisk,
} from "@/lib/ledger/operations";
import type { LedgerState } from "@/lib/ledger/types";

export function createLinkTools(ledger: LedgerState) {
  const linkAssetRiskTool = tool({
    description:
      "資産IDとリスクIDを1対で紐づける（多対多）。両方のIDが存在する必要がある。同じ組み合わせは重複登録されない。",
    inputSchema: z.object({
      assetId: z.string().uuid().describe("資産のUUID"),
      riskId: z.string().uuid().describe("リスクのUUID"),
    }),
    execute: async ({ assetId, riskId }) => {
      const asset = getAsset(ledger, assetId);
      if (!asset) {
        return { ok: false as const, message: "指定したIDの資産はありません。" };
      }
      const risk = getRisk(ledger, riskId);
      if (!risk) {
        return { ok: false as const, message: "指定したIDのリスクはありません。" };
      }
      const result = linkAssetRisk(ledger, assetId, riskId);
      return {
        ok: true as const,
        message: result.message,
        alreadyLinked: result.alreadyLinked,
        assetId,
        riskId,
        assetName: asset.name,
        riskTitle: risk.title,
      };
    },
  });

  const unlinkAssetRiskTool = tool({
    description:
      "資産とリスクの紐づけを1本解除する。該当がなければその旨を返す。",
    inputSchema: z.object({
      assetId: z.string().uuid().describe("資産のUUID"),
      riskId: z.string().uuid().describe("リスクのUUID"),
    }),
    execute: async ({ assetId, riskId }) => {
      const result = unlinkAssetRisk(ledger, assetId, riskId);
      return {
        ok: true as const,
        message: result.message,
        removed: result.removed,
        assetId,
        riskId,
      };
    },
  });

  const listLinksForAssetTool = tool({
    description: "指定した資産に紐づいているリスクIDの一覧を返す。",
    inputSchema: z.object({
      assetId: z.string().uuid().describe("資産のUUID"),
    }),
    execute: async ({ assetId }) => {
      const riskIds = getRiskIdsForAsset(ledger, assetId);
      return {
        assetId,
        count: riskIds.length,
        riskIds,
      };
    },
  });

  const listLinksForRiskTool = tool({
    description: "指定したリスクに紐づいている資産IDの一覧を返す。",
    inputSchema: z.object({
      riskId: z.string().uuid().describe("リスクのUUID"),
    }),
    execute: async ({ riskId }) => {
      const assetIds = getAssetIdsForRisk(ledger, riskId);
      return {
        riskId,
        count: assetIds.length,
        assetIds,
      };
    },
  });

  const listAllAssetRiskLinksTool = tool({
    description:
      "資産とリスクの紐づけを全件取得する（件数が多い場合は一覧ツールで個別に絞る）。",
    inputSchema: z.object({}),
    execute: async () => {
      const links = listLinks(ledger);
      return {
        count: links.length,
        links: links.map((l) => ({ assetId: l.assetId, riskId: l.riskId })),
      };
    },
  });

  return {
    linkAssetRisk: linkAssetRiskTool,
    unlinkAssetRisk: unlinkAssetRiskTool,
    listLinksForAsset: listLinksForAssetTool,
    listLinksForRisk: listLinksForRiskTool,
    listAllAssetRiskLinks: listAllAssetRiskLinksTool,
  } as const;
}
