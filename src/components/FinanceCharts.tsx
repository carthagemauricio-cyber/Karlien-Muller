import React, { useState } from 'react';
import {
  CategoryBreakdownItem,
  formatMonthKeyLabel,
  formatMzn,
  getFinanceCategoryLabel,
  MonthlyChartPoint,
} from '../lib/financeUtils';
import { FinanceMonthlyAggregate, FinanceYearlyAggregate } from '../types';
import { useTheme } from '../lib/theme';

function compactMzn(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}k`;
  return `${sign}${Math.round(abs)}`;
}

const CHART_COLORS = [
  '#075B46', // primary emerald
  '#0B7659', // secondary emerald
  '#C9A227', // premium gold
  '#16805E', // vibrant emerald
  '#064536', // deep emerald
  '#D64545', // semantic error / crimson
  '#2E9A74', // soft jade
  '#E2C879', // light gold
  '#8B6C12', // antique gold
  '#64766D', // sage slate
  '#D99A27', // warning amber
];

interface EmptyChartProps {
  message: string;
}

const EmptyChartState: React.FC<EmptyChartProps> = ({ message }) => (
  <div className="h-36 flex items-center justify-center rounded-xl border border-dashed border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] px-3 text-center text-xs text-[#64766D] dark:text-[#B6C9BE]">
    {message}
  </div>
);

/* 1. Dual Bar Chart: Income vs Expenses / Tithes vs Offerings */
interface DualSeriesItem {
  label: string;
  aValue: number;
  bValue: number;
  aName: string;
  bName: string;
  extraLabel?: string;
}

export const InteractiveDualBarChart: React.FC<{
  title: string;
  subtitle?: string;
  items: DualSeriesItem[];
  aColor?: string;
  bColor?: string;
  aLegend: string;
  bLegend: string;
  lang: 'pt' | 'en';
  emptyText: string;
}> = ({
  title,
  subtitle,
  items,
  aColor = '#075B46',
  bColor = '#DC2626',
  aLegend,
  bLegend,
  lang,
  emptyText,
}) => {
  const { isDark } = useTheme();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gridStroke = isDark ? '#294638' : '#D6E5DC';
  const hoverBandFill = isDark ? '#11241C' : '#DCECE5';
  const axisTextClass = 'fill-[#64766D] dark:fill-[#B6C9BE] text-[10px] font-mono';
  const labelTextClass = 'fill-[#243B32] dark:fill-[#F4F8F5] text-[10px] font-medium';
  const slice = items.slice(-12);
  const maxVal = Math.max(
    1,
    ...slice.flatMap((d) => [d.aValue, d.bValue])
  );

  const activeItem = hoveredIdx !== null && slice[hoveredIdx] ? slice[hoveredIdx] : null;

  return (
    <div className="sacred-surface rounded-xl p-3 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">{title}</h3>
          {subtitle && <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#243B32] dark:text-[#F4F8F5] shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: aColor }} />
            <span>{aLegend}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: bColor }} />
            <span>{bLegend}</span>
          </span>
        </div>
      </div>

      {slice.length === 0 ? (
        <EmptyChartState message={emptyText} />
      ) : (
        <>
          <div className="min-h-[36px] flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] text-xs">
            {activeItem ? (
              <>
                <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">{activeItem.label}</span>
                <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
                  <span style={{ color: aColor }}>
                    {activeItem.aName}: {formatMzn(activeItem.aValue, lang)}
                  </span>
                  <span style={{ color: bColor }}>
                    {activeItem.bName}: {formatMzn(activeItem.bValue, lang)}
                  </span>
                  {activeItem.extraLabel && (
                    <span className="text-[#243B32] dark:text-[#F4F8F5] font-semibold">{activeItem.extraLabel}</span>
                  )}
                </div>
              </>
            ) : (
              <span className="text-[#64766D] dark:text-[#B6C9BE]">
                {lang === 'en'
                  ? 'Hover or tap any bar to inspect exact MZN values.'
                  : 'Passe o cursor ou toque numa barra para ver os valores exactos em MT.'}
              </span>
            )}
          </div>

          <div className="w-full overflow-x-auto pb-1">
            <svg
              viewBox={`0 0 ${Math.max(420, slice.length * 64 + 60)} 220`}
              className="w-full min-w-[340px] h-44 select-none"
              role="img"
              aria-label={title}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                const y = 180 - step * 150;
                return (
                  <g key={step}>
                    <line
                      x1="48"
                      x2={Math.max(410, slice.length * 64 + 48)}
                      y1={y}
                      y2={y}
                      stroke={gridStroke}
                      strokeDasharray={step > 0 ? '3 3' : undefined}
                    />
                    <text
                      x="42"
                      y={y + 4}
                      textAnchor="end"
                      className={axisTextClass}
                    >
                      {compactMzn(maxVal * step)}
                    </text>
                  </g>
                );
              })}

              {slice.map((item, idx) => {
                const groupX = 62 + idx * 64;
                const aHeight = Math.max(item.aValue > 0 ? 3 : 0, (item.aValue / maxVal) * 150);
                const bHeight = Math.max(item.bValue > 0 ? 3 : 0, (item.bValue / maxVal) * 150);
                const isActive = hoveredIdx === idx;

                return (
                  <g
                    key={item.label}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(idx)}
                    className="cursor-pointer"
                  >
                    {isActive && (
                      <rect
                        x={groupX - 6}
                        y={20}
                        width={46}
                        height={162}
                        rx={8}
                        fill={hoverBandFill}
                      />
                    )}
                    <rect
                      x={groupX}
                      y={180 - aHeight}
                      width={15}
                      height={aHeight}
                      rx={4}
                      fill={aColor}
                      opacity={hoveredIdx === null || isActive ? 0.95 : 0.45}
                    />
                    <rect
                      x={groupX + 19}
                      y={180 - bHeight}
                      width={15}
                      height={bHeight}
                      rx={4}
                      fill={bColor}
                      opacity={hoveredIdx === null || isActive ? 0.95 : 0.45}
                    />
                    <text
                      x={groupX + 17}
                      y={198}
                      textAnchor="middle"
                      className={labelTextClass}
                    >
                      {item.label.length > 9 ? item.label.slice(0, 9) : item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </>
      )}
    </div>
  );
};

/* 2. Single Bar / Area Line Chart for Evolution (Income Evolution, Monthly Expenses, Balance Evolution) */
export const InteractiveLineBarChart: React.FC<{
  title: string;
  subtitle?: string;
  points: { label: string; value: number }[];
  color: string;
  variant: 'area' | 'bar';
  lang: 'pt' | 'en';
  emptyText: string;
  allowNegative?: boolean;
}> = ({
  title,
  subtitle,
  points,
  color,
  variant,
  lang,
  emptyText,
  allowNegative = false,
}) => {
  const { isDark } = useTheme();
  const gridStroke = isDark ? '#294638' : '#D6E5DC';
  const zeroStroke = isDark ? '#3D6351' : '#B6C9BE';
  const dotFill = isDark ? '#193328' : '#FFFFFF';
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const slice = points.slice(-12);

  const values = slice.map((p) => p.value);
  const minVal = allowNegative ? Math.min(0, ...values) : 0;
  const maxVal = Math.max(1, ...values);
  const span = Math.max(1, maxVal - minVal);
  const zeroY = 180 - ((0 - minVal) / span) * 145;

  const activePoint = hoveredIdx !== null && slice[hoveredIdx] ? slice[hoveredIdx] : null;
  const width = Math.max(420, slice.length * 56 + 70);

  const coords = slice.map((pt, idx) => {
    const x =
      slice.length === 1
        ? width / 2
        : 65 + (idx * (width - 95)) / Math.max(1, slice.length - 1);
    const y = 180 - ((pt.value - minVal) / span) * 145;
    return { x, y, pt };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `M ${coords[0].x},${zeroY} ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(' ') +
        ` L ${coords[coords.length - 1].x},${zeroY} Z`
      : '';

  return (
    <div className="sacred-surface rounded-xl p-3 space-y-4">
      <div>
        <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">{title}</h3>
        {subtitle && <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-0.5">{subtitle}</p>}
      </div>

      {slice.length === 0 ? (
        <EmptyChartState message={emptyText} />
      ) : (
        <>
          <div className="min-h-[34px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] text-xs">
            {activePoint ? (
              <>
                <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">{activePoint.label}</span>
                <span className="font-mono-tabular font-bold" style={{ color }}>
                  {formatMzn(activePoint.value, lang)}
                </span>
              </>
            ) : (
              <span className="text-[#64766D] dark:text-[#B6C9BE]">
                {lang === 'en'
                  ? 'Hover or tap a point to view exact amount.'
                  : 'Passe o cursor ou toque para ver o valor exacto.'}
              </span>
            )}
          </div>

          <div className="w-full overflow-x-auto pb-1">
            <svg
              viewBox={`0 0 ${width} 215`}
              className="w-full min-w-[320px] h-40 select-none"
              role="img"
              aria-label={title}
            >
              {[0, 0.5, 1].map((frac) => {
                const v = minVal + span * frac;
                const y = 180 - frac * 145;
                return (
                  <g key={frac}>
                    <line
                      x1="50"
                      x2={width - 20}
                      y1={y}
                      y2={y}
                      stroke={gridStroke}
                      strokeDasharray="3 3"
                    />
                    <text
                      x="44"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[#64766D] dark:fill-[#B6C9BE] text-[10px] font-mono"
                    >
                      {compactMzn(v)}
                    </text>
                  </g>
                );
              })}

              {allowNegative && (
                <line
                  x1="50"
                  x2={width - 20}
                  y1={zeroY}
                  y2={zeroY}
                  stroke={zeroStroke}
                  strokeWidth="1.5"
                />
              )}

              {variant === 'area' ? (
                <>
                  {coords.length > 1 && (
                    <>
                      <path d={areaPath} fill={color} fillOpacity={0.14} />
                      <polyline
                        fill="none"
                        stroke={color}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylinePoints}
                      />
                    </>
                  )}
                  {coords.map(({ x, y, pt }, idx) => {
                    const isActive = hoveredIdx === idx;
                    return (
                      <g
                        key={pt.label}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() => setHoveredIdx(idx)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={x}
                          cy={y}
                          r={isActive ? 6 : 4.2}
                          fill={dotFill}
                          stroke={color}
                          strokeWidth="2.5"
                        />
                        <text
                          x={x}
                          y={198}
                          textAnchor="middle"
                          className="fill-[#243B32] dark:fill-[#F4F8F5] text-[10px] font-medium"
                        >
                          {pt.label.length > 8 ? pt.label.slice(0, 8) : pt.label}
                        </text>
                      </g>
                    );
                  })}
                </>
              ) : (
                slice.map((pt, idx) => {
                  const barX = 62 + idx * 54;
                  const barH = Math.max(pt.value > 0 ? 4 : 0, (pt.value / maxVal) * 145);
                  const isActive = hoveredIdx === idx;
                  return (
                    <g
                      key={pt.label}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => setHoveredIdx(idx)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={barX}
                        y={180 - barH}
                        width={28}
                        height={barH}
                        rx={6}
                        fill={color}
                        opacity={hoveredIdx === null || isActive ? 0.92 : 0.45}
                      />
                      <text
                        x={barX + 14}
                        y={198}
                        textAnchor="middle"
                        className="fill-[#243B32] dark:fill-[#F4F8F5] text-[10px] font-medium"
                      >
                        {pt.label.length > 8 ? pt.label.slice(0, 8) : pt.label}
                      </text>
                    </g>
                  );
                })
              )}
            </svg>
          </div>
        </>
      )}
    </div>
  );
};

/* 3. Interactive Donut Chart for Expense Distribution by Category */
export const ExpenseCategoryDonutChart: React.FC<{
  title: string;
  subtitle?: string;
  items: CategoryBreakdownItem[];
  totalAmountMzn: number;
  lang: 'pt' | 'en';
  emptyText: string;
}> = ({ title, subtitle, items, totalAmountMzn, lang, emptyText }) => {
  const { isDark } = useTheme();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const trackStroke = isDark ? '#11241C' : '#DCECE5';
  const radius = 66;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const slices = items.map((item, idx) => {
    const fraction = totalAmountMzn > 0 ? item.amountMzn / totalAmountMzn : 0;
    const strokeLength = fraction * circumference;
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += strokeLength;
    return {
      ...item,
      color: CHART_COLORS[idx % CHART_COLORS.length],
      strokeLength,
      dashOffset,
    };
  });

  const active = hoveredIdx !== null && slices[hoveredIdx] ? slices[hoveredIdx] : null;

  return (
    <div className="sacred-surface rounded-xl p-3 space-y-4">
      <div>
        <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">{title}</h3>
        {subtitle && <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-0.5">{subtitle}</p>}
      </div>

      {slices.length === 0 ? (
        <EmptyChartState message={emptyText} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="md:col-span-5 flex items-center justify-center">
            <div className="relative w-36 h-36 sm:w-40 sm:h-40">
              <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={trackStroke}
                  strokeWidth="24"
                />
                {slices.map((slice, idx) => {
                  const isActive = hoveredIdx === idx;
                  return (
                    <circle
                      key={slice.category}
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth={isActive ? 28 : 24}
                      strokeDasharray={`${slice.strokeLength} ${circumference}`}
                      strokeDashoffset={slice.dashOffset}
                      opacity={hoveredIdx === null || isActive ? 1 : 0.45}
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => setHoveredIdx(idx)}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE] truncate max-w-[120px]">
                  {active
                    ? getFinanceCategoryLabel(active.category, lang)
                    : lang === 'en'
                      ? 'Total Expenses'
                      : 'Total Despesas'}
                </span>
                <span className="font-mono-tabular text-sm font-bold text-[#243B32] dark:text-[#F4F8F5] mt-0.5">
                  {formatMzn(active ? active.amountMzn : totalAmountMzn, lang)}
                </span>
                {active && (
                  <span className="text-[11px] font-semibold text-[#0B7659] dark:text-[#6CD0A9]">
                    {active.percentage}%
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="md:col-span-7 space-y-1 max-h-44 overflow-y-auto custom-scrollbar pr-1">
            {slices.map((slice, idx) => (
              <button
                key={slice.category}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(idx === hoveredIdx ? null : idx)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] text-left transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] truncate">
                    {getFinanceCategoryLabel(slice.category, lang)}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono-tabular text-xs">
                  <span className="text-[#64766D] dark:text-[#B6C9BE]">{slice.percentage}%</span>
                  <span className="font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {formatMzn(slice.amountMzn, lang)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* Helper builders for the 7 Admin Charts + Member Transparency Charts */
export function mapMonthlySeriesForCharts(
  monthly: (FinanceMonthlyAggregate | MonthlyChartPoint)[],
  lang: 'pt' | 'en'
) {
  let running = 0;
  return monthly.map((m) => {
    const net = m.incomeMzn - m.expensesMzn;
    running = 'runningBalanceMzn' in m ? m.runningBalanceMzn : running + net;
    return {
      ...m,
      label: formatMonthKeyLabel(m.monthKey, lang),
      runningBalanceMzn: running,
    };
  });
}

export function mapYearlySeriesForCharts(yearly: FinanceYearlyAggregate[], lang: 'pt' | 'en') {
  return yearly.map((y) => ({
    label: y.year,
    aValue: y.incomeMzn,
    bValue: y.expensesMzn,
    aName: lang === 'en' ? 'Income' : 'Receitas',
    bName: lang === 'en' ? 'Expenses' : 'Despesas',
    extraLabel: `${lang === 'en' ? 'Net' : 'Saldo'}: ${formatMzn(y.netBalanceMzn, lang)}`,
  }));
}
