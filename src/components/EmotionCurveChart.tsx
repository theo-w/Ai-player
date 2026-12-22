import { useState } from 'react';
import type { TimelineNode } from '../types';
import { EMOTION_LABELS } from '../data/defaultPersonas';

interface EmotionCurveChartProps {
  timeline: TimelineNode[];
  churnPointMinute?: number;
}

export function EmotionCurveChart({ timeline, churnPointMinute = -1 }: EmotionCurveChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!timeline || timeline.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-[#667085] border border-dashed border-[#E4E7EC] rounded-lg">
        暂无情绪时间轴数据
      </div>
    );
  }

  const width = 680;
  const height = 240;
  const padLeft = 40;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const sorted = [...timeline].sort((a, b) => a.minute - b.minute);
  const count = sorted.length;

  const getX = (idx: number) =>
    count === 1 ? padLeft + chartW / 2 : padLeft + (idx / (count - 1)) * chartW;
  const getY = (val: number) => padTop + chartH - (Math.max(0, Math.min(100, val)) / 100) * chartH;

  const makePath = (getter: (n: TimelineNode) => number) =>
    sorted
      .map((node, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(getter(node)).toFixed(1)}`)
      .join(' ');

  const flowPath = makePath((n) => n.flowScore);
  const frustrationPath = makePath((n) => n.frustrationScore);
  const spendPath = makePath((n) => n.spendingImpulse);

  const flowArea = `${flowPath} L ${getX(count - 1).toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const yTicks = [0, 25, 50, 75, 100];
  const activeNode = hoveredIdx !== null ? sorted[hoveredIdx] : null;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-5 text-xs text-[#475467]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#1D4ED8] inline-block" />
            心流投入度
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#B91C1C] inline-block" />
            挫败/烦躁值
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#15803D] inline-block border-t border-dashed border-[#15803D]" />
            付费冲动
          </span>
        </div>
        {churnPointMinute > 0 && (
          <span className="text-xs font-medium text-[#B91C1C] tabular-nums">
            预警：预计第 {churnPointMinute} 分钟出现流失风险
          </span>
        )}
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-auto select-none"
          role="img"
          aria-label="玩家情绪与心流变化曲线"
        >
          {/* Grid lines */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={tick === 75 ? '#FECACA' : '#EEF2F6'}
                  strokeDasharray={tick === 75 ? '4 4' : undefined}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#667085] text-[10px] font-mono tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          <text
            x={width - padRight}
            y={getY(75) - 5}
            textAnchor="end"
            className="fill-[#B91C1C] text-[9px]"
          >
            挫败警戒线 75
          </text>

          {/* Soft flow area */}
          <path d={flowArea} fill="#1D4ED8" fillOpacity={0.06} />

          {/* Lines */}
          <path d={flowPath} fill="none" stroke="#1D4ED8" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
          <path d={frustrationPath} fill="none" stroke="#B91C1C" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <path
            d={spendPath}
            fill="none"
            stroke="#15803D"
            strokeWidth={1.6}
            strokeDasharray="4 3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Interactive nodes */}
          {sorted.map((node, i) => {
            const x = getX(i);
            const isHovered = hoveredIdx === i;
            return (
              <g
                key={`${node.minute}-${i}`}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x - chartW / Math.max(count * 2, 4)}
                  y={padTop}
                  width={chartW / Math.max(count, 2)}
                  height={chartH + padBottom}
                  fill="transparent"
                />
                {isHovered && (
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + chartH}
                    stroke="#CBD5E1"
                    strokeWidth={1}
                  />
                )}
                <circle
                  cx={x}
                  cy={getY(node.flowScore)}
                  r={isHovered ? 4.8 : 3.2}
                  fill="#FFFFFF"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                />
                <circle
                  cx={x}
                  cy={getY(node.frustrationScore)}
                  r={isHovered ? 4.5 : 3}
                  fill={node.frictionFlag ? '#B91C1C' : '#FFFFFF'}
                  stroke="#B91C1C"
                  strokeWidth={1.8}
                />
                <circle
                  cx={x}
                  cy={getY(node.spendingImpulse)}
                  r={isHovered ? 4 : 2.5}
                  fill="#FFFFFF"
                  stroke="#15803D"
                  strokeWidth={1.6}
                />
                <text
                  x={x}
                  y={height - 14}
                  textAnchor="middle"
                  className="fill-[#475467] text-[10px] font-mono tabular-nums"
                >
                  {node.minute}m
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Hover detail bar */}
      <div className="mt-2 min-h-[44px] px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E4E7EC] rounded-lg text-xs flex flex-wrap items-center justify-between gap-2">
        {activeNode ? (
          <>
            <div className="flex items-center gap-2 text-[#111827] font-medium">
              <span className="font-mono tabular-nums text-[#1D4ED8]">{activeNode.minute}m</span>
              <span>{activeNode.stageLabel}</span>
              <span aria-hidden="true" className="text-[#98A2B3]">·</span>
              <span style={{ color: EMOTION_LABELS[activeNode.emotionState]?.color || '#475467' }}>
                {EMOTION_LABELS[activeNode.emotionState]?.label || activeNode.emotionState}
              </span>
            </div>
            <div className="flex items-center gap-4 font-mono tabular-nums text-[#475467]">
              <span>心流 {activeNode.flowScore}</span>
              <span>挫败 {activeNode.frustrationScore}</span>
              <span>付费冲动 {activeNode.spendingImpulse}</span>
            </div>
          </>
        ) : (
          <span className="text-[#667085]">将鼠标移至曲线节点上，查看对应分钟的操作阶段、情绪状态与三项指标读数。</span>
        )}
      </div>
    </div>
  );
}
