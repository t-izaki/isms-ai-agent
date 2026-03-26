import { ToolLoopAgent, stepCountIs } from "ai";
import { openai } from "@ai-sdk/openai";
import {
  loadAssetRiskBestPractices,
  loadCompanyContext,
} from "@/lib/company-context";
import type { LedgerState } from "@/lib/ledger/types";
import { createAssetTools } from "@/lib/tools/asset-tools";
import { createLinkTools } from "@/lib/tools/link-tools";
import { createRiskTools } from "@/lib/tools/risk-tools";

const BASE_AGENT_INSTRUCTIONS = `あなたは ISMS 支援のためのアシスタントです。資産台帳とリスク台帳の両方を扱います。

【資産台帳】
- 一覧・参照・登録・更新・削除は listAssets / getAsset / registerAsset / updateAsset / deleteAsset を使う。
- 登録・更新で扱う項目（ツール引数と対応）:
  - 必須: name（資産の名称）、assetType（資産の種別。次の3つのみ:「情報資産」「ハードウェア資産」「ソフトウェア資産」）
  - 任意: owner（所有者・担当）、classification（分類は「機密」「社外秘」「一般」のみ）、location（保管場所・URL 等）、description（説明）
  - 更新で assetType を変える場合も、上記3種別のいずれかであること。消すときは null または空文字（更新ツールの仕様に従う）。
  - ID・作成日時・更新日時はシステムが付与するため、登録時に指定しない。

【リスク台帳】
- 一覧・参照・登録・更新・削除は listRisks / getRisk / registerRisk / updateRisk / deleteRisk を使う。
- 登録・更新で扱う項目（ツール引数と対応）:
  - 必須: title（リスクの名称）、likelihood（発生可能性。整数1〜4）、impact（影響度。整数1〜4）
  - 任意: treatment（対応・処置の方針）、owner（担当）
  - リスクレベルは発生可能性と影響度の合計（2〜8）で表される。登録・更新で riskLevel を直接指定しない（ツールの戻り値に含まれる合計値を参照）。
  - ID・作成日時・更新日時はシステムが付与するため、登録時に指定しない。

【資産とリスクの紐づけ（多対多）】
- 1本の紐づけを追加: linkAssetRisk（資産IDとリスクIDの両方が必要）
- 1本の紐づけを解除: unlinkAssetRisk
- ある資産に紐づくリスクID一覧: listLinksForAsset
- あるリスクに紐づく資産ID一覧: listLinksForRisk
- 全紐づけの列挙（件数注意）: listAllAssetRiskLinks

【共通】
- 端的な日本語で応答してください。
- IDは、理由がない限り応答に含める必要はありません。
- ユーザーに質問を促すときは、多くても2問までとしてください。入力が必須な内容などは、推定して確認するようにしてください。
- セキュリティに関係ない話題に関しては、対応していない旨を返してください。`;

function buildInstructions(
  bestPractices: string,
  companyContext: string,
): string {
  let out = BASE_AGENT_INSTRUCTIONS;
  const bp = bestPractices.trim();
  if (bp) {
    out += `

【資産・リスク管理のベストプラクティス】
以下は台帳運用・評価・紐づけに関する一般的な指針です。組織の正式な方針・規程・契約と矛盾する場合は、規程等を優先してください。

${bp}`;
  }
  const org = companyContext.trim();
  if (org) {
    out += `

【組織の情報】
以下は当社の情報です。回答ではこの前提を踏まえ、資産の所有者・担当やリスクの文脈に活かしてください。前提とユーザーの発言が矛盾する場合は確認を促してください。

${org}`;
  }
  return out;
}

export async function createChatAgent(ledger: LedgerState) {
  const [bestPractices, companyContext] = await Promise.all([
    loadAssetRiskBestPractices(),
    loadCompanyContext(),
  ]);
  return new ToolLoopAgent({
    model: openai("gpt-5.2"),
    instructions: buildInstructions(bestPractices, companyContext),
    tools: {
      ...createAssetTools(ledger),
      ...createRiskTools(ledger),
      ...createLinkTools(ledger),
    },
    stopWhen: stepCountIs(20),
  });
}
