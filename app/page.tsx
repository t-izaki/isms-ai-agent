"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { ChatMarkdown } from "@/app/components/ChatMarkdown";
import { RelationNetwork } from "@/app/components/RelationNetwork";
import {
  applyAssistantToolOutputsToLedger,
  cloneLedger,
  loadLedgerFromStorage,
  saveLedgerToStorage,
  type Asset,
  type AssetRiskLink,
  type LedgerState,
  type Risk,
} from "@/lib/ledger";
import {
  getNetworkForAsset,
  getNetworkForRisk,
  type NetworkNodeKind,
  type NetworkPayload,
} from "@/lib/network-graph";
import { riskLevel } from "@/lib/risk-level";
import { getToolUiLabel } from "@/lib/tool-ui-labels";

type RegisterTab = "assets" | "risks";

type RegisterDetail =
  | null
  | { kind: "asset"; item: Asset }
  | { kind: "risk"; item: Risk };

type RiskSortKey =
  | "id"
  | "title"
  | "likelihood"
  | "impact"
  | "level"
  | "owner"
  | "treatment"
  | "updatedAt";

function compareRiskField(a: Risk, b: Risk, key: RiskSortKey): number {
  switch (key) {
    case "id":
      return a.id.localeCompare(b.id);
    case "title":
      return a.title.localeCompare(b.title, "ja");
    case "likelihood":
      return a.likelihood - b.likelihood;
    case "impact":
      return a.impact - b.impact;
    case "level":
      return riskLevel(a) - riskLevel(b);
    case "owner":
      return (a.owner ?? "").localeCompare(b.owner ?? "", "ja");
    case "treatment":
      return (a.treatment ?? "").localeCompare(b.treatment ?? "", "ja");
    case "updatedAt":
      return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
    default:
      return 0;
  }
}

function RiskSortTh({
  column,
  label,
  sort,
  onToggle,
  sticky,
}: {
  column: RiskSortKey;
  label: string;
  sort: { key: RiskSortKey; dir: "asc" | "desc" };
  onToggle: (key: RiskSortKey) => void;
  sticky?: boolean;
}) {
  const active = sort.key === column;
  return (
    <th
      className={
        sticky
          ? "sticky left-0 z-10 bg-zinc-50 px-2 py-2 dark:bg-zinc-900"
          : "px-2 py-2"
      }
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle(column);
        }}
        className="flex w-full items-center gap-1 text-left font-medium text-zinc-700 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      >
        <span>{label}</span>
        {active && (
          <span className="text-[10px] opacity-80" aria-hidden>
            {sort.dir === "asc" ? "↑" : "↓"}
          </span>
        )}
      </button>
    </th>
  );
}

function isToolPart(
  part: { type: string; [k: string]: unknown }
): part is {
  type: string;
  toolName?: string;
  state?: string;
  output?: unknown;
  approval?: { id: string };
  input?: unknown;
} {
  return part.type.startsWith("tool-") || part.type === "dynamic-tool";
}

function MessagePart({
  part,
  onToolApproval,
}: {
  part: { type: string; text?: string; [k: string]: unknown };
  onToolApproval?: (approvalId: string, approved: boolean, reason?: string) => void;
}) {
  if (part.type === "text" && "text" in part) {
    return <ChatMarkdown content={part.text ?? ""} />;
  }
  if (isToolPart(part)) {
    const toolName =
      "toolName" in part && part.toolName != null
        ? String(part.toolName)
        : part.type.replace(/^tool-/, "");
    const state =
      "state" in part && typeof part.state === "string" ? part.state : undefined;
    const output = "output" in part ? part.output : undefined;
    const approval =
      part.approval && typeof part.approval === "object" && "id" in part.approval
        ? (part.approval as { id: string })
        : null;
    const approvalId = approval?.id;
    const isApprovalRequested = state === "approval-requested" && typeof approvalId === "string" && onToolApproval;
    const label = getToolUiLabel(toolName, state);
    const errorText =
      state === "output-error" && "errorText" in part && typeof part.errorText === "string"
        ? part.errorText
        : null;

    return (
      <div className="mt-2 rounded border border-zinc-300 bg-zinc-50 px-2 py-1.5 text-xs dark:border-zinc-600 dark:bg-zinc-800">
        <span className="font-medium text-zinc-600 dark:text-zinc-400">🔧 {label}</span>
        {isApprovalRequested && (
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="text-zinc-600 dark:text-zinc-400">実行してよい？</span>
            <button
              type="button"
              onClick={() => onToolApproval(approvalId, true)}
              className="rounded bg-green-600 px-2 py-1 text-white hover:bg-green-700"
            >
              許可
            </button>
            <button
              type="button"
              onClick={() => onToolApproval(approvalId, false, "ユーザーが拒否しました")}
              className="rounded bg-red-600 px-2 py-1 text-white hover:bg-red-700"
            >
              拒否
            </button>
          </div>
        )}
        {state === "output-available" && output !== undefined && (
          <details className="mt-1">
            <summary className="cursor-pointer select-none text-zinc-500 underline decoration-zinc-400 decoration-dotted underline-offset-2 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200">
              結果の JSON を表示
            </summary>
            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words border-t border-zinc-200 pt-1 text-zinc-700 dark:border-zinc-600 dark:text-zinc-300">
              {typeof output === "object" ? JSON.stringify(output, null, 2) : String(output)}
            </pre>
          </details>
        )}
        {state === "output-error" && errorText != null && (
          <details className="mt-1">
            <summary className="cursor-pointer select-none text-zinc-500 underline decoration-zinc-400 decoration-dotted underline-offset-2 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200">
              エラー詳細を表示
            </summary>
            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words border-t border-zinc-200 pt-1 text-red-700 dark:border-zinc-600 dark:text-red-300">
              {errorText}
            </pre>
          </details>
        )}
        {state === "output-denied" && (
          <p className="mt-1 text-amber-600 dark:text-amber-400">実行が拒否されました</p>
        )}
      </div>
    );
  }
  return null;
}

export default function ChatPage() {
  const [input, setInput] = useState("");
  const [registerTab, setRegisterTab] = useState<RegisterTab>("assets");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [risks, setRisks] = useState<Risk[]>([]);
  const [links, setLinks] = useState<AssetRiskLink[]>([]);
  const [ledgerHydrated, setLedgerHydrated] = useState(false);
  const [riskSort, setRiskSort] = useState<{
    key: RiskSortKey;
    dir: "asc" | "desc";
  }>({ key: "title", dir: "asc" });
  const [detail, setDetail] = useState<RegisterDetail>(null);
  const pendingLedgerRef = useRef<LedgerState | null>(null);
  /** useChat の Chat は初回マウント時の transport を使い続けるため、台帳は ref 経由で常に最新を渡す */
  const ledgerRef = useRef<LedgerState>({ assets: [], risks: [], links: [] });

  useLayoutEffect(() => {
    ledgerRef.current = { assets, risks, links };
  }, [assets, risks, links]);

  /* eslint-disable react-hooks/refs -- fetch 内の ref はリクエスト送信時のみ */
  const chatTransport = useMemo(
    () =>
      new DefaultChatTransport({
        body: () => ({
          ledger: cloneLedger(ledgerRef.current),
        }),
        fetch: async (url, init) => {
          pendingLedgerRef.current = cloneLedger(ledgerRef.current);
          return globalThis.fetch(url, init);
        },
      }),
    []
  );
  /* eslint-enable react-hooks/refs */

  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  /** ユーザーが下端付近にいるときだけ、ストリーミング中も自動で追従する */
  const stickToBottomRef = useRef(true);
  const CHAT_INPUT_MAX_HEIGHT_PX = 240;

  useLayoutEffect(() => {
    const ta = chatInputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, CHAT_INPUT_MAX_HEIGHT_PX)}px`;
  }, [input]);

  const { messages, sendMessage, status, addToolApprovalResponse } = useChat({
    transport: chatTransport,
    onFinish: ({ message }) => {
      if (message.role !== "assistant") return;
      const base = pendingLedgerRef.current;
      if (!base) return;
      const next = applyAssistantToolOutputsToLedger(base, message);
      setAssets(next.assets);
      setRisks(next.risks);
      setLinks(next.links);
      saveLedgerToStorage(next);
      pendingLedgerRef.current = null;
    },
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  const onChatScroll = useCallback(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  }, []);

  useLayoutEffect(() => {
    const el = chatScrollRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const sortedRisks = useMemo(() => {
    const copy = [...risks];
    const dir = riskSort.dir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      const c = compareRiskField(a, b, riskSort.key) * dir;
      if (c !== 0) return c;
      return a.id.localeCompare(b.id);
    });
    return copy;
  }, [risks, riskSort]);

  const toggleRiskSort = useCallback((key: RiskSortKey) => {
    setRiskSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  }, []);

  const reloadRegisters = useCallback(() => {
    const loaded = loadLedgerFromStorage();
    setAssets(loaded.assets);
    setRisks(loaded.risks);
    setLinks(loaded.links);
  }, []);

  // マウント後に localStorage を読む（サーバと初期クライアントは空のままに揃える）
  useEffect(() => {
    const loaded = loadLedgerFromStorage();
    setAssets(loaded.assets);
    setRisks(loaded.risks);
    setLinks(loaded.links);
    setLedgerHydrated(true);
  }, []);

  useEffect(() => {
    if (!ledgerHydrated) return;
    saveLedgerToStorage({ assets, risks, links });
  }, [ledgerHydrated, assets, risks, links]);

  useEffect(() => {
    chatInputRef.current?.focus();
  }, []);

  const detailResolved = useMemo((): RegisterDetail => {
    if (!detail) return null;
    if (detail.kind === "asset") {
      const next = assets.find((a) => a.id === detail.item.id);
      return next ? { kind: "asset", item: next } : null;
    }
    const next = risks.find((r) => r.id === detail.item.id);
    return next ? { kind: "risk", item: next } : null;
  }, [detail, assets, risks]);

  const networkFocusKey =
    detailResolved == null ? null : `${detailResolved.kind}:${detailResolved.item.id}`;

  const networkResult = useMemo(() => {
    if (!networkFocusKey) {
      return { ok: null as NetworkPayload | null, error: null as string | null };
    }
    const sep = networkFocusKey.indexOf(":");
    const kind = networkFocusKey.slice(0, sep) as "asset" | "risk";
    const id = networkFocusKey.slice(sep + 1);
    const ledger: LedgerState = { assets, risks, links };
    const payload =
      kind === "asset"
        ? getNetworkForAsset(id, ledger)
        : getNetworkForRisk(id, ledger);
    if (!payload) {
      return { ok: null, error: "データが見つかりません。" };
    }
    return { ok: payload, error: null };
  }, [networkFocusKey, assets, risks, links]);

  const network = networkResult.ok;
  const networkError = networkResult.error;

  const handleNodeSelect = useCallback(
    (kind: NetworkNodeKind, id: string) => {
      if (kind === "asset") {
        const item = assets.find((a) => a.id === id);
        if (item) {
          setRegisterTab("assets");
          setDetail({ kind: "asset", item });
        }
      } else {
        const item = risks.find((r) => r.id === id);
        if (item) {
          setRegisterTab("risks");
          setDetail({ kind: "risk", item });
        }
      }
    },
    [assets, risks]
  );

  const handleToolApproval = (approvalId: string, approved: boolean, reason?: string) => {
    addToolApprovalResponse({ id: approvalId, approved, reason });
  };

  const showDetailView =
    detailResolved != null &&
    ((detailResolved.kind === "asset" && registerTab === "assets") ||
      (detailResolved.kind === "risk" && registerTab === "risks"));

  return (
    <div className="flex h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      <div className="flex flex-1 min-h-0 w-full">
        {/* 左: チャット */}
        <main className="flex w-[420px] shrink-0 flex-col gap-4 border-r border-zinc-200 p-4 dark:border-zinc-800">
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            ISMS 台帳エージェント
          </h1>
          <div
            ref={chatScrollRef}
            onScroll={onChatScroll}
            className="flex-1 min-h-0 space-y-4 overflow-y-auto rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {messages.length === 0 && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                メッセージを送信して会話を始めてください。例:「サーバーAをハードウェア資産として資産台帳に登録」「リスクとして不正アクセスの可能性を登録」「資産IDとリスクIDを紐づけて」「リスク一覧を表示して」
              </p>
            )}
            {messages.map((message) => (
              <div
                key={message.id}
                className={
                  message.role === "user"
                    ? "ml-auto max-w-[85%] rounded-lg bg-zinc-200 px-3 py-2 text-right dark:bg-zinc-700"
                    : "rounded-lg bg-zinc-100 px-3 py-2 dark:bg-zinc-800"
                }
              >
                <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                  {message.role === "user" ? "You" : "AI"}
                </span>
                <div className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">
                  {message.parts.map((part, i) => (
                    <MessagePart
                      key={`${message.id}-${i}`}
                      part={part as { type: string; text?: string; [k: string]: unknown }}
                      onToolApproval={handleToolApproval}
                    />
                  ))}
                </div>
              </div>
            ))}
            {status === "streaming" && (
              <span className="text-zinc-400">...</span>
            )}
          </div>
          <form
            className="flex shrink-0 items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!input.trim()) return;
              stickToBottomRef.current = true;
              sendMessage({ text: input.trim() });
              setInput("");
            }}
          >
            <textarea
              ref={chatInputRef}
              rows={1}
              className="max-h-[240px] min-h-[2.5rem] flex-1 resize-none overflow-y-auto rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm leading-snug text-zinc-900 placeholder-zinc-500 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-400"
              placeholder="メッセージを入力..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey) return;
                // IME 変換確定の Enter では送信しない（isComposing / keyCode 229）
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                if (!input.trim() || status === "streaming") return;
                stickToBottomRef.current = true;
                sendMessage({ text: input.trim() });
                setInput("");
              }}
              disabled={status === "streaming"}
            />
            <button
              type="submit"
              disabled={status === "streaming"}
              className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              送信
            </button>
          </form>
        </main>

        {/* 右: 台帳（タブ） */}
        <aside className="flex min-w-0 flex-1 flex-col border-l border-zinc-200 dark:border-zinc-800">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex min-w-0">
              <button
                type="button"
                onClick={() => {
                  setRegisterTab("assets");
                  setDetail(null);
                }}
                className={
                  registerTab === "assets"
                    ? "border-b-2 border-zinc-900 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 dark:border-zinc-100 dark:bg-zinc-950 dark:text-zinc-100"
                    : "border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                }
              >
                資産台帳
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegisterTab("risks");
                  setDetail(null);
                }}
                className={
                  registerTab === "risks"
                    ? "border-b-2 border-zinc-900 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 dark:border-zinc-100 dark:bg-zinc-950 dark:text-zinc-100"
                    : "border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                }
              >
                リスク台帳
              </button>
            </div>
            <button
              type="button"
              onClick={reloadRegisters}
              className="mr-2 shrink-0 rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              再読込
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-auto bg-white dark:bg-zinc-950">
            {showDetailView && detailResolved?.kind === "asset" && (
              <div className="space-y-4 p-4">
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="text-sm font-medium text-zinc-600 underline-offset-2 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-200"
                >
                  ← 一覧に戻る
                </button>
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {detailResolved.item.name}
                </h2>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[120px_1fr]">
                  <dt className="text-zinc-500 dark:text-zinc-400">ID</dt>
                  <dd className="break-all font-mono text-xs text-zinc-800 dark:text-zinc-200">
                    {detailResolved.item.id}
                  </dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">種別</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">{detailResolved.item.assetType ?? "—"}</dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">所有者</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">{detailResolved.item.owner ?? "—"}</dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">分類</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">{detailResolved.item.classification ?? "—"}</dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">場所</dt>
                  <dd className="break-words text-zinc-900 dark:text-zinc-100">{detailResolved.item.location ?? "—"}</dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">説明</dt>
                  <dd className="whitespace-pre-wrap break-words text-zinc-700 dark:text-zinc-300">
                    {detailResolved.item.description ?? "—"}
                  </dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">作成</dt>
                  <dd className="text-zinc-600 dark:text-zinc-400">
                    {new Date(detailResolved.item.createdAt).toLocaleString("ja-JP")}
                  </dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">更新</dt>
                  <dd className="text-zinc-600 dark:text-zinc-400">
                    {new Date(detailResolved.item.updatedAt).toLocaleString("ja-JP")}
                  </dd>
                </dl>
                <RelationNetwork
                  data={network}
                  loading={false}
                  error={networkError}
                  onSelectNode={handleNodeSelect}
                />
              </div>
            )}
            {showDetailView && detailResolved?.kind === "risk" && (
              <div className="space-y-4 p-4">
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="text-sm font-medium text-zinc-600 underline-offset-2 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-200"
                >
                  ← 一覧に戻る
                </button>
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {detailResolved.item.title}
                </h2>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[120px_1fr]">
                  <dt className="text-zinc-500 dark:text-zinc-400">ID</dt>
                  <dd className="break-all font-mono text-xs text-zinc-800 dark:text-zinc-200">
                    {detailResolved.item.id}
                  </dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">発生可能性</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">{detailResolved.item.likelihood}</dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">影響度</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">{detailResolved.item.impact}</dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">レベル（合計）</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">
                    {riskLevel(detailResolved.item)}
                  </dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">担当</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">{detailResolved.item.owner ?? "—"}</dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">対応</dt>
                  <dd className="whitespace-pre-wrap break-words text-zinc-700 dark:text-zinc-300">
                    {detailResolved.item.treatment ?? "—"}
                  </dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">作成</dt>
                  <dd className="text-zinc-600 dark:text-zinc-400">
                    {new Date(detailResolved.item.createdAt).toLocaleString("ja-JP")}
                  </dd>
                  <dt className="text-zinc-500 dark:text-zinc-400">更新</dt>
                  <dd className="text-zinc-600 dark:text-zinc-400">
                    {new Date(detailResolved.item.updatedAt).toLocaleString("ja-JP")}
                  </dd>
                </dl>
                <RelationNetwork
                  data={network}
                  loading={false}
                  error={networkError}
                  onSelectNode={handleNodeSelect}
                />
              </div>
            )}
            {!showDetailView && registerTab === "assets" && (
              <>
                {!ledgerHydrated && (
                  <p className="p-4 text-sm text-zinc-500">読み込み中…</p>
                )}
                {ledgerHydrated && assets.length === 0 && (
                  <p className="p-4 text-sm text-zinc-500 dark:text-zinc-400">
                    登録された資産はありません。チャットから登録するか、エージェントに依頼してください。
                  </p>
                )}
                {ledgerHydrated && assets.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
                          <th className="sticky left-0 z-10 bg-zinc-50 px-2 py-2 font-medium text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                            ID
                          </th>
                          <th className="px-2 py-2 font-medium text-zinc-700 dark:text-zinc-300">名前</th>
                          <th className="px-2 py-2 font-medium text-zinc-700 dark:text-zinc-300">種別</th>
                          <th className="px-2 py-2 font-medium text-zinc-700 dark:text-zinc-300">所有者</th>
                          <th className="px-2 py-2 font-medium text-zinc-700 dark:text-zinc-300">分類</th>
                          <th className="px-2 py-2 font-medium text-zinc-700 dark:text-zinc-300">場所</th>
                          <th className="px-2 py-2 font-medium text-zinc-700 dark:text-zinc-300">説明</th>
                          <th className="px-2 py-2 font-medium text-zinc-700 dark:text-zinc-300">更新</th>
                        </tr>
                      </thead>
                      <tbody>
                        {assets.map((a) => (
                          <tr
                            key={a.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setRegisterTab("assets");
                              setDetail({ kind: "asset", item: a });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setRegisterTab("assets");
                                setDetail({ kind: "asset", item: a });
                              }
                            }}
                            className="cursor-pointer border-b border-zinc-100 hover:bg-zinc-50 dark:border-zinc-800/80 dark:hover:bg-zinc-900"
                          >
                            <td className="sticky left-0 max-w-[140px] bg-white px-2 py-2 font-mono text-[10px] text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
                              <span title={a.id} className="line-clamp-2 break-all">
                                {a.id}
                              </span>
                            </td>
                            <td className="max-w-[160px] px-2 py-2 text-zinc-900 dark:text-zinc-100">
                              <span className="line-clamp-2 break-words">{a.name}</span>
                            </td>
                            <td className="max-w-[100px] px-2 py-2 text-zinc-700 dark:text-zinc-300">
                              {a.assetType ?? "—"}
                            </td>
                            <td className="max-w-[100px] px-2 py-2 text-zinc-700 dark:text-zinc-300">
                              {a.owner ?? "—"}
                            </td>
                            <td className="max-w-[80px] px-2 py-2 text-zinc-700 dark:text-zinc-300">
                              {a.classification ?? "—"}
                            </td>
                            <td className="max-w-[120px] px-2 py-2 text-zinc-700 dark:text-zinc-300">
                              <span className="line-clamp-2 break-words">{a.location ?? "—"}</span>
                            </td>
                            <td className="max-w-[200px] px-2 py-2 text-zinc-600 dark:text-zinc-400">
                              <span className="line-clamp-2 break-words">{a.description ?? "—"}</span>
                            </td>
                            <td className="whitespace-nowrap px-2 py-2 text-zinc-500 dark:text-zinc-500">
                              {new Date(a.updatedAt).toLocaleString("ja-JP", {
                                month: "numeric",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
            {!showDetailView && registerTab === "risks" && (
              <>
                {!ledgerHydrated && (
                  <p className="p-4 text-sm text-zinc-500">読み込み中…</p>
                )}
                {ledgerHydrated && risks.length === 0 && (
                  <p className="p-4 text-sm text-zinc-500 dark:text-zinc-400">
                    登録されたリスクはありません。チャットから登録するか、エージェントに依頼してください。
                  </p>
                )}
                {ledgerHydrated && risks.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
                          <RiskSortTh
                            column="id"
                            label="ID"
                            sort={riskSort}
                            onToggle={toggleRiskSort}
                            sticky
                          />
                          <RiskSortTh
                            column="title"
                            label="名称"
                            sort={riskSort}
                            onToggle={toggleRiskSort}
                          />
                          <RiskSortTh
                            column="likelihood"
                            label="発生可能性"
                            sort={riskSort}
                            onToggle={toggleRiskSort}
                          />
                          <RiskSortTh
                            column="impact"
                            label="影響度"
                            sort={riskSort}
                            onToggle={toggleRiskSort}
                          />
                          <RiskSortTh
                            column="level"
                            label="レベル"
                            sort={riskSort}
                            onToggle={toggleRiskSort}
                          />
                          <RiskSortTh
                            column="owner"
                            label="担当"
                            sort={riskSort}
                            onToggle={toggleRiskSort}
                          />
                          <RiskSortTh
                            column="treatment"
                            label="対応"
                            sort={riskSort}
                            onToggle={toggleRiskSort}
                          />
                          <RiskSortTh
                            column="updatedAt"
                            label="更新"
                            sort={riskSort}
                            onToggle={toggleRiskSort}
                          />
                        </tr>
                      </thead>
                      <tbody>
                        {sortedRisks.map((r) => (
                          <tr
                            key={r.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setRegisterTab("risks");
                              setDetail({ kind: "risk", item: r });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setRegisterTab("risks");
                                setDetail({ kind: "risk", item: r });
                              }
                            }}
                            className="cursor-pointer border-b border-zinc-100 hover:bg-zinc-50 dark:border-zinc-800/80 dark:hover:bg-zinc-900"
                          >
                            <td className="sticky left-0 max-w-[140px] bg-white px-2 py-2 font-mono text-[10px] text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
                              <span title={r.id} className="line-clamp-2 break-all">
                                {r.id}
                              </span>
                            </td>
                            <td className="max-w-[140px] px-2 py-2 text-zinc-900 dark:text-zinc-100">
                              <span className="line-clamp-2 break-words">{r.title}</span>
                            </td>
                            <td className="max-w-[72px] px-2 py-2 text-zinc-700 dark:text-zinc-300">
                              {r.likelihood}
                            </td>
                            <td className="max-w-[72px] px-2 py-2 text-zinc-700 dark:text-zinc-300">
                              {r.impact}
                            </td>
                            <td className="max-w-[72px] px-2 py-2 text-zinc-700 dark:text-zinc-300">
                              {riskLevel(r)}
                            </td>
                            <td className="max-w-[80px] px-2 py-2 text-zinc-700 dark:text-zinc-300">
                              {r.owner ?? "—"}
                            </td>
                            <td className="max-w-[140px] px-2 py-2 text-zinc-600 dark:text-zinc-400">
                              <span className="line-clamp-2 break-words">{r.treatment ?? "—"}</span>
                            </td>
                            <td className="whitespace-nowrap px-2 py-2 text-zinc-500 dark:text-zinc-500">
                              {new Date(r.updatedAt).toLocaleString("ja-JP", {
                                month: "numeric",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
