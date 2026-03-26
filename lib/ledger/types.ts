/** 資産として登録・更新で許可する種別のみ */
export const ASSET_KINDS = ["情報資産", "ハードウェア資産", "ソフトウェア資産"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

/** 資産の分類（機密区分）。登録・更新ではこの3値のみ */
export const ASSET_CLASSIFICATIONS = ["機密", "社外秘", "一般"] as const;
export type AssetClassification = (typeof ASSET_CLASSIFICATIONS)[number];

export type Asset = {
  id: string;
  name: string;
  /** 種別（許可値のみ。既存データに他表記が残る場合あり） */
  assetType?: string;
  /** 所有者・担当 */
  owner?: string;
  /** 機密性・分類（許可値のみ。既存データに不正値が残る場合は読み込み時に除去） */
  classification?: AssetClassification;
  /** 保管場所・URL 等 */
  location?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
};

export type AssetInput = {
  name: string;
  assetType: AssetKind;
  owner?: string;
  classification?: AssetClassification;
  location?: string;
  description?: string;
};

/** 各フィールド: undefined = 変更なし、null または "" = クリア */
export type AssetUpdate = {
  name?: string;
  assetType?: string | null;
  owner?: string | null;
  classification?: AssetClassification | null;
  location?: string | null;
  description?: string | null;
};

/** 発生可能性・影響度はいずれも 1〜4。レベルは両者の合計（2〜8）。 */
export type Risk = {
  id: string;
  title: string;
  likelihood: number;
  impact: number;
  treatment?: string;
  owner?: string;
  createdAt: string;
  updatedAt: string;
};

export type RiskInput = {
  title: string;
  likelihood: number;
  impact: number;
  treatment?: string;
  owner?: string;
};

export type RiskUpdate = {
  title?: string;
  likelihood?: number;
  impact?: number;
  treatment?: string | null;
  owner?: string | null;
};

/** 資産とリスクの多対多の1本（重複なし） */
export type AssetRiskLink = {
  assetId: string;
  riskId: string;
};

export type LedgerState = {
  assets: Asset[];
  risks: Risk[];
  links: AssetRiskLink[];
};
