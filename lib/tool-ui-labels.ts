/**
 * チャット UI 用: ツール名と実行状態から表示文言を返す。
 */
const TOOL_UI_LABELS: Record<
  string,
  { running: string; done: string; error: string }
> = {
  listAssets: {
    running: "資産一覧を取得しています...",
    done: "資産一覧を取得しました",
    error: "資産一覧の取得でエラーが発生しました",
  },
  getAsset: {
    running: "資産の詳細を取得しています...",
    done: "資産の詳細を取得しました",
    error: "資産の詳細取得でエラーが発生しました",
  },
  registerAsset: {
    running: "資産を登録しています...",
    done: "資産を登録しました",
    error: "資産の登録でエラーが発生しました",
  },
  updateAsset: {
    running: "資産を更新しています...",
    done: "資産を更新しました",
    error: "資産の更新でエラーが発生しました",
  },
  deleteAsset: {
    running: "資産を削除しています...",
    done: "資産を削除しました",
    error: "資産の削除でエラーが発生しました",
  },
  listRisks: {
    running: "リスク一覧を取得しています...",
    done: "リスク一覧を取得しました",
    error: "リスク一覧の取得でエラーが発生しました",
  },
  getRisk: {
    running: "リスクの詳細を取得しています...",
    done: "リスクの詳細を取得しました",
    error: "リスクの詳細取得でエラーが発生しました",
  },
  registerRisk: {
    running: "リスクを登録しています...",
    done: "リスクを登録しました",
    error: "リスクの登録でエラーが発生しました",
  },
  updateRisk: {
    running: "リスクを更新しています...",
    done: "リスクを更新しました",
    error: "リスクの更新でエラーが発生しました",
  },
  deleteRisk: {
    running: "リスクを削除しています...",
    done: "リスクを削除しました",
    error: "リスクの削除でエラーが発生しました",
  },
  linkAssetRisk: {
    running: "資産とリスクを紐づけています...",
    done: "資産とリスクを紐づけました",
    error: "資産とリスクの紐づけでエラーが発生しました",
  },
  unlinkAssetRisk: {
    running: "資産とリスクの紐づけを解除しています...",
    done: "資産とリスクの紐づけを解除しました",
    error: "紐づけ解除でエラーが発生しました",
  },
  listLinksForAsset: {
    running: "資産に紐づくリンク一覧を取得しています...",
    done: "資産に紐づくリンク一覧を取得しました",
    error: "リンク一覧の取得でエラーが発生しました",
  },
  listLinksForRisk: {
    running: "リスクに紐づくリンク一覧を取得しています...",
    done: "リスクに紐づくリンク一覧を取得しました",
    error: "リンク一覧の取得でエラーが発生しました",
  },
  listAllAssetRiskLinks: {
    running: "すべての資産・リスク紐づけを取得しています...",
    done: "すべての資産・リスク紐づけを取得しました",
    error: "紐づけ一覧の取得でエラーが発生しました",
  },
};

export function getToolUiLabel(
  toolName: string,
  state: string | undefined
): string {
  const row = TOOL_UI_LABELS[toolName];
  if (!row) {
    switch (state) {
      case "output-available":
        return `「${toolName}」が完了しました`;
      case "output-error":
        return `「${toolName}」でエラーが発生しました`;
      default:
        return `「${toolName}」を実行しています...`;
    }
  }
  switch (state) {
    case "output-available":
      return row.done;
    case "output-error":
      return row.error;
    case "output-denied":
      return `${row.running.replace(/\.\.\.$/, "")}（拒否）`;
    default:
      return row.running;
  }
}
