"use client";

import { useMemo, type CSSProperties } from "react";

import type { NetworkNodeKind, NetworkPayload } from "@/lib/network-graph";

type RelationNetworkProps = {
  data: NetworkPayload | null;
  loading?: boolean;
  error?: string | null;
  onSelectNode?: (kind: NetworkNodeKind, id: string) => void;
};

const VIEW_W = 520;
const VIEW_H = 320;

function yStack(count: number, marginTop: number, usableH: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [marginTop + usableH / 2];
  return Array.from({ length: count }, (_, i) => marginTop + (usableH * i) / (count - 1));
}

function sortWithFocus<T extends { id: string; label: string }>(
  items: T[],
  focusId: string
): T[] {
  return [...items].sort((a, b) => {
    if (a.id === focusId) return -1;
    if (b.id === focusId) return 1;
    return a.label.localeCompare(b.label, "ja");
  });
}

/** 二部グラフ: 資産列とリスク列を左右に分け、フォーカスを左列の先頭に置く */
function layoutNodes(payload: NetworkPayload): Map<string, { x: number; y: number }> {
  const { focus, nodes } = payload;
  const leftX = 108;
  const rightX = VIEW_W - 108;
  const marginTop = 52;
  const marginBottom = 44;
  const usableH = VIEW_H - marginTop - marginBottom;

  const assets = sortWithFocus(
    nodes.filter((n) => n.kind === "asset"),
    focus.kind === "asset" ? focus.id : ""
  );
  const risks = sortWithFocus(
    nodes.filter((n) => n.kind === "risk"),
    focus.kind === "risk" ? focus.id : ""
  );

  const m = new Map<string, { x: number; y: number }>();

  if (focus.kind === "asset") {
    const yA = yStack(assets.length, marginTop, usableH);
    const yR = yStack(risks.length, marginTop, usableH);
    assets.forEach((node, i) => m.set(node.id, { x: leftX, y: yA[i]! }));
    risks.forEach((node, i) => m.set(node.id, { x: rightX, y: yR[i]! }));
  } else {
    const yR = yStack(risks.length, marginTop, usableH);
    const yA = yStack(assets.length, marginTop, usableH);
    risks.forEach((node, i) => m.set(node.id, { x: leftX, y: yR[i]! }));
    assets.forEach((node, i) => m.set(node.id, { x: rightX, y: yA[i]! }));
  }

  return m;
}

function edgePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): string {
  const dx = Math.max(48, Math.abs(x2 - x1) * 0.35);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
}

export function RelationNetwork({
  data,
  loading,
  error,
  onSelectNode,
}: RelationNetworkProps) {
  const positions = useMemo(() => (data ? layoutNodes(data) : null), [data]);

  if (loading) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-400">
        紐づけ図を読み込み中…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (!data || !positions) {
    return null;
  }

  const { focus, nodes, edges } = data;
  const assetFill = "url(#rn-asset-grad)";
  const riskFill = "url(#rn-risk-grad)";
  const lineStroke = "var(--rn-line)";

  return (
    <div
      className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/40"
      style={
        {
          ["--rn-asset"]: "#2563eb",
          ["--rn-risk"]: "#d97706",
          ["--rn-line"]: "rgba(113, 113, 122, 0.85)",
        } as CSSProperties
      }
    >
      <p className="border-b border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
        紐づけネットワーク
      </p>
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="h-auto w-full max-h-[min(400px,55vh)] dark:[--rn-asset:#60a5fa] dark:[--rn-risk:#fbbf24] dark:[--rn-line:rgba(161,161,170,0.7)]"
        role="img"
        aria-label="資産とリスクの紐づけ図"
      >
        <defs>
          <linearGradient id="rn-asset-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--rn-asset)" stopOpacity={1} />
            <stop offset="100%" stopColor="var(--rn-asset)" stopOpacity={0.82} />
          </linearGradient>
          <linearGradient id="rn-risk-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--rn-risk)" stopOpacity={1} />
            <stop offset="100%" stopColor="var(--rn-risk)" stopOpacity={0.82} />
          </linearGradient>
          <filter id="rn-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="1.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <text
          x={108}
          y={28}
          textAnchor="middle"
          className="pointer-events-none fill-zinc-500 text-[11px] font-semibold dark:fill-zinc-400"
          style={{ fontSize: 11 }}
        >
          {focus.kind === "asset" ? "資産" : "リスク"}
        </text>
        <text
          x={VIEW_W - 108}
          y={28}
          textAnchor="middle"
          className="pointer-events-none fill-zinc-500 text-[11px] font-semibold dark:fill-zinc-400"
          style={{ fontSize: 11 }}
        >
          {focus.kind === "asset" ? "リスク" : "資産"}
        </text>
        <line
          x1={VIEW_W / 2}
          y1={36}
          x2={VIEW_W / 2}
          y2={VIEW_H - 12}
          stroke="rgba(113, 113, 122, 0.22)"
          strokeWidth={1}
          strokeDasharray="4 6"
        />
        {edges.map((e) => {
          const pa = positions.get(e.assetId);
          const pr = positions.get(e.riskId);
          if (!pa || !pr) return null;
          return (
            <path
              key={`${e.assetId}-${e.riskId}`}
              d={edgePath(pa.x, pa.y, pr.x, pr.y)}
              fill="none"
              stroke={lineStroke}
              strokeWidth={1.35}
              strokeLinecap="round"
              opacity={0.92}
            />
          );
        })}
        {nodes.map((node) => {
          const p = positions.get(node.id);
          if (!p) return null;
          const isFocus = node.id === focus.id;
          const fill = node.kind === "asset" ? assetFill : riskFill;
          const r = isFocus ? 14 : 11;
          return (
            <g key={node.id}>
              <circle
                cx={p.x}
                cy={p.y}
                r={r}
                fill={fill}
                stroke={isFocus ? "#18181b" : "#fafafa"}
                strokeWidth={isFocus ? 2.5 : 1.5}
                filter={isFocus ? "url(#rn-glow)" : undefined}
                className={
                  onSelectNode
                    ? "cursor-pointer transition-opacity hover:opacity-90"
                    : undefined
                }
                onClick={() => onSelectNode?.(node.kind, node.id)}
              />
              <text
                x={p.x}
                y={p.y + r + 14}
                textAnchor="middle"
                className="pointer-events-none fill-zinc-800 text-[9px] dark:fill-zinc-200"
                style={{ fontSize: 9 }}
              >
                {node.label.length > 18 ? `${node.label.slice(0, 18)}…` : node.label}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="border-t border-zinc-200 px-3 py-2 text-[10px] text-zinc-500 dark:border-zinc-700 dark:text-zinc-500">
        青＝資産、橙＝リスク。ノードをクリックするとその台帳の詳細に切り替わります。
      </p>
    </div>
  );
}
