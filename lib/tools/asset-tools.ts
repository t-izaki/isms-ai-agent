import { tool } from "ai";
import { z } from "zod";

import {
  deleteAsset,
  getAsset,
  listAssets,
  registerAsset,
  updateAsset,
} from "@/lib/ledger/operations";
import type { LedgerState } from "@/lib/ledger/types";
import { ASSET_CLASSIFICATIONS, ASSET_KINDS } from "@/lib/ledger/types";

const assetKindSchema = z.enum(ASSET_KINDS);
const assetClassificationSchema = z.enum(ASSET_CLASSIFICATIONS);

export function createAssetTools(ledger: LedgerState) {
  const listAssetsTool = tool({
    description:
      "資産台帳の一覧を取得する。任意でキーワード検索（名前・説明・種別・所有者・場所・分類に部分一致）。",
    inputSchema: z.object({
      search: z
        .string()
        .optional()
        .describe("検索キーワード。省略時は全件（名前順）。"),
    }),
    execute: async ({ search }) => {
      const items = listAssets(ledger, search);
      return {
        count: items.length,
        assets: items.map((a) => ({
          id: a.id,
          name: a.name,
          assetType: a.assetType,
          owner: a.owner,
          classification: a.classification,
          location: a.location,
          description: a.description,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt,
        })),
      };
    },
  });

  const getAssetTool = tool({
    description: "資産IDで1件の詳細を取得する。",
    inputSchema: z.object({
      id: z.string().uuid().describe("資産のUUID"),
    }),
    execute: async ({ id }) => {
      const asset = getAsset(ledger, id);
      if (!asset) {
        return { found: false as const, message: "指定したIDの資産はありません。" };
      }
      return { found: true as const, asset };
    },
  });

  const registerAssetTool = tool({
    description:
      "資産台帳に新しい資産を登録する。名前と種別が必須。種別は「情報資産」「ハードウェア資産」「ソフトウェア資産」のいずれかのみ。分類は「機密」「社外秘」「一般」のいずれかのみ（省略可）。",
    inputSchema: z.object({
      name: z.string().min(1).describe("資産名"),
      assetType: assetKindSchema.describe("資産の種別（許可される値のみ）"),
      owner: z.string().optional().describe("所有者・担当者"),
      classification: assetClassificationSchema
        .optional()
        .describe("機密区分（機密・社外秘・一般のいずれか）"),
      location: z.string().optional().describe("保管場所・URL"),
      description: z.string().optional().describe("説明・備考"),
    }),
    execute: async (input) => {
      try {
        const asset = registerAsset(ledger, input);
        return {
          ok: true as const,
          message: "資産を登録しました。",
          asset,
        };
      } catch (e) {
        const message = e instanceof Error ? e.message : "登録に失敗しました。";
        return { ok: false as const, message };
      }
    },
  });

  const updateAssetTool = tool({
    description:
      "既存の資産を更新する。変更するフィールドだけ指定する。項目を消すときは空文字または null を渡す。",
    inputSchema: z.object({
      id: z.string().uuid().describe("資産のUUID"),
      name: z.string().min(1).optional().describe("資産名"),
      assetType: z
        .union([assetKindSchema, z.null(), z.literal("")])
        .optional()
        .describe("資産の種別。変更しない場合は省略。消すときは null または空文字。"),
      owner: z.union([z.string(), z.null()]).optional().describe("所有者"),
      classification: z
        .union([assetClassificationSchema, z.null(), z.literal("")])
        .optional()
        .describe("機密区分（機密・社外秘・一般）。変更しない場合は省略。消すときは null または空文字。"),
      location: z.union([z.string(), z.null()]).optional().describe("保管場所"),
      description: z.union([z.string(), z.null()]).optional().describe("説明"),
    }),
    execute: async ({ id, ...rest }) => {
      const patch: Parameters<typeof updateAsset>[2] = {};
      const clearable = (v: string | null) =>
        v === null || v.trim() === "" ? null : v.trim();

      if (rest.name !== undefined) patch.name = rest.name.trim();
      if (rest.assetType !== undefined) {
        patch.assetType =
          rest.assetType === null || rest.assetType === "" ? null : rest.assetType;
      }
      if (rest.owner !== undefined) patch.owner = clearable(rest.owner);
      if (rest.classification !== undefined) {
        patch.classification =
          rest.classification === null || rest.classification === ""
            ? null
            : rest.classification;
      }
      if (rest.location !== undefined) patch.location = clearable(rest.location);
      if (rest.description !== undefined) patch.description = clearable(rest.description);

      try {
        const asset = updateAsset(ledger, id, patch);
        if (!asset) {
          return { ok: false as const, message: "指定したIDの資産はありません。" };
        }
        return { ok: true as const, message: "資産を更新しました。", asset };
      } catch (e) {
        const message = e instanceof Error ? e.message : "更新に失敗しました。";
        return { ok: false as const, message };
      }
    },
  });

  const deleteAssetTool = tool({
    description: "資産台帳から資産を削除する。削除前にユーザーが意図しているか確認すること。",
    inputSchema: z.object({
      id: z.string().uuid().describe("削除する資産のUUID"),
    }),
    execute: async ({ id }) => {
      const { deleted } = deleteAsset(ledger, id);
      if (!deleted) {
        return { ok: false as const, message: "指定したIDの資産はありません。" };
      }
      return { ok: true as const, message: "資産を削除しました。", id };
    },
  });

  return {
    listAssets: listAssetsTool,
    getAsset: getAssetTool,
    registerAsset: registerAssetTool,
    updateAsset: updateAssetTool,
    deleteAsset: deleteAssetTool,
  } as const;
}
