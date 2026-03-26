import { readFile } from "fs/promises";
import { join } from "path";

const COMPANY_CONTEXT_PATH = join(process.cwd(), "data", "company-context.md");
const ASSET_RISK_BEST_PRACTICES_PATH = join(
  process.cwd(),
  "data",
  "asset-risk-best-practices.md",
);

/**
 * 企業・組織の前提情報（Markdown）。
 * ファイルが無い場合は空文字（エージェントはベース指示のみ）。
 */
export async function loadCompanyContext(): Promise<string> {
  try {
    return await readFile(COMPANY_CONTEXT_PATH, "utf-8");
  } catch (e: unknown) {
    const err = e as NodeJS.ErrnoException;
    if (err.code === "ENOENT") return "";
    throw e;
  }
}

/**
 * 資産・リスク管理のベストプラクティス（Markdown）。
 * ファイルが無い場合は空文字。
 */
export async function loadAssetRiskBestPractices(): Promise<string> {
  try {
    return await readFile(ASSET_RISK_BEST_PRACTICES_PATH, "utf-8");
  } catch (e: unknown) {
    const err = e as NodeJS.ErrnoException;
    if (err.code === "ENOENT") return "";
    throw e;
  }
}
