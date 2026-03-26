"use server";

/**
 * サーバ側で実行されるアクション。サーバの情報を返す。
 * ツールから「サーバの状態を教えて」「サーバアクションを実行して」などと言われたときに使う。
 */
export async function getServerSideInfo(): Promise<{
  message: string;
  timestamp: string;
  timezone: string;
  platform: string;
}> {
  const now = new Date();
  return {
    message: "サーバアクションから取得した情報です",
    timestamp: now.toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    platform: "server (Next.js)",
  };
}
