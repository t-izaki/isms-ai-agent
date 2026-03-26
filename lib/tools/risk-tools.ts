import { tool } from "ai";
import { z } from "zod";

import {
  deleteRisk,
  getRisk,
  listRisks,
  registerRisk,
  updateRisk,
} from "@/lib/ledger/operations";
import type { LedgerState } from "@/lib/ledger/types";
import { riskLevel } from "@/lib/risk-level";

const score14 = z.number().int().min(1).max(4);

export function createRiskTools(ledger: LedgerState) {
  const listRisksTool = tool({
    description:
      "リスク台帳の一覧を取得する。任意でキーワード検索（名称・レベル合計・対応・担当に部分一致）。",
    inputSchema: z.object({
      search: z.string().optional().describe("検索キーワード。省略時は全件（名称順）。"),
    }),
    execute: async ({ search }) => {
      const items = listRisks(ledger, search);
      return {
        count: items.length,
        risks: items.map((r) => ({
          id: r.id,
          title: r.title,
          likelihood: r.likelihood,
          impact: r.impact,
          riskLevel: riskLevel(r),
          treatment: r.treatment,
          owner: r.owner,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        })),
      };
    },
  });

  const getRiskTool = tool({
    description: "リスクIDで1件の詳細を取得する。",
    inputSchema: z.object({
      id: z.string().uuid().describe("リスクのUUID"),
    }),
    execute: async ({ id }) => {
      const risk = getRisk(ledger, id);
      if (!risk) {
        return { found: false as const, message: "指定したIDのリスクはありません。" };
      }
      return {
        found: true as const,
        risk: {
          ...risk,
          riskLevel: riskLevel(risk),
        },
      };
    },
  });

  const registerRiskTool = tool({
    description:
      "リスク台帳に新しいリスクを登録する。名称（title）、発生可能性（likelihood）・影響度（impact）は必須。いずれも整数1〜4。レベルは自動的に両者の合計（2〜8）になる。",
    inputSchema: z.object({
      title: z.string().min(1).describe("リスクの名称"),
      likelihood: score14.describe("発生可能性（1〜4）"),
      impact: score14.describe("影響度（1〜4）"),
      treatment: z.string().optional().describe("対応・処置の方針"),
      owner: z.string().optional().describe("担当者"),
    }),
    execute: async (input) => {
      const risk = registerRisk(ledger, input);
      return {
        ok: true as const,
        message: "リスクを登録しました。",
        risk: { ...risk, riskLevel: riskLevel(risk) },
      };
    },
  });

  const updateRiskTool = tool({
    description:
      "既存のリスクを更新する。変更するフィールドだけ指定する。発生可能性・影響度は1〜4の整数。項目を消すときは空文字または null を渡す（対応・担当のみ）。",
    inputSchema: z.object({
      id: z.string().uuid().describe("リスクのUUID"),
      title: z.string().min(1).optional().describe("名称"),
      likelihood: score14.optional().describe("発生可能性（1〜4）"),
      impact: score14.optional().describe("影響度（1〜4）"),
      treatment: z.union([z.string(), z.null()]).optional(),
      owner: z.union([z.string(), z.null()]).optional(),
    }),
    execute: async ({ id, ...rest }) => {
      const patch: Parameters<typeof updateRisk>[2] = {};
      const clearable = (v: string | null) =>
        v === null || v.trim() === "" ? null : v.trim();

      if (rest.title !== undefined) patch.title = rest.title.trim();
      if (rest.likelihood !== undefined) patch.likelihood = rest.likelihood;
      if (rest.impact !== undefined) patch.impact = rest.impact;
      if (rest.treatment !== undefined) patch.treatment = clearable(rest.treatment);
      if (rest.owner !== undefined) patch.owner = clearable(rest.owner);

      const risk = updateRisk(ledger, id, patch);
      if (!risk) {
        return { ok: false as const, message: "指定したIDのリスクはありません。" };
      }
      return {
        ok: true as const,
        message: "リスクを更新しました。",
        risk: { ...risk, riskLevel: riskLevel(risk) },
      };
    },
  });

  const deleteRiskTool = tool({
    description: "リスク台帳からリスクを削除する。削除前にユーザーが意図しているか確認すること。",
    inputSchema: z.object({
      id: z.string().uuid().describe("削除するリスクのUUID"),
    }),
    execute: async ({ id }) => {
      const { deleted } = deleteRisk(ledger, id);
      if (!deleted) {
        return { ok: false as const, message: "指定したIDのリスクはありません。" };
      }
      return { ok: true as const, message: "リスクを削除しました。", id };
    },
  });

  return {
    listRisks: listRisksTool,
    getRisk: getRiskTool,
    registerRisk: registerRiskTool,
    updateRisk: updateRiskTool,
    deleteRisk: deleteRiskTool,
  } as const;
}
