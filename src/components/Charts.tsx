import React, { useState } from "react";
import { DailyTrend, ProxyByLayer, SubjectComparison } from "../types";

// 1. Daily Trend Chart: Dynamic Line / Spline SVG Chart
interface DailyTrendChartProps {
  data: DailyTrend[];
}

export const DailyTrendChart: React.FC<DailyTrendChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 500;
  const height = 220;
  const padding = 40;

  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  // Find max rate (usually 100)
  const maxRate = 100;

  // Map points to SVG coordinates
  const points = data.map((d, i) => {
    const x = padding + (i / (data.length - 1)) * chartWidth;
    const y = padding + chartHeight - (d.attendanceRate / maxRate) * chartHeight;
    return { x, y, ...d };
  });

  // Generate SVG path d-string
  let pathD = "";
  if (points.length > 0) {
    pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      // Linear or subtle curve
      pathD += ` L ${points[i].x} ${points[i].y}`;
    }
  }

  return (
    <div className="relative bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between h-full shadow-sm hover:border-slate-300 transition-all duration-300">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-bold text-slate-700 tracking-wider uppercase font-sans">
            7-Day Attendance & Proxy Trends
          </h3>
          <div className="flex items-center space-x-4 text-xs font-medium text-slate-600">
            <span className="flex items-center">
              <span className="w-3 h-3 rounded-full bg-indigo-600 mr-1.5 inline-block"></span>
              Attendance Rate
            </span>
            <span className="flex items-center">
              <span className="w-3 h-3 rounded bg-rose-500/80 mr-1.5 inline-block"></span>
              Proxies Blocked
            </span>
          </div>
        </div>

        <div className="relative w-full overflow-hidden">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
            {/* Grid Lines */}
            {[0, 25, 50, 75, 100].map((val) => {
               const y = padding + chartHeight - (val / 100) * chartHeight;
               return (
                <g key={val}>
                  <line
                    x1={padding}
                    y1={y}
                    x2={width - padding}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <text
                    x={padding - 10}
                    y={y + 4}
                    fill="#94a3b8"
                    fontSize="10"
                    textAnchor="end"
                    className="font-mono"
                  >
                    {val}%
                  </text>
                </g>
              );
            })}

            {/* X Axis Labels */}
            {points.map((pt, i) => (
              <text
                key={i}
                x={pt.x}
                y={height - padding + 18}
                fill="#94a3b8"
                fontSize="10"
                textAnchor="middle"
                className="font-mono font-medium"
              >
                {pt.day}
              </text>
            ))}

            {/* Attendance Line Area Gradient */}
            <path
              d={`${pathD} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`}
              fill="url(#trendGrad)"
              opacity="0.08"
            />

            {/* Gradients */}
            <defs>
              <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4f46e5" />
                <stop offset="100%" stopColor="#4f46e5" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Core Attendance Line */}
            <path
              d={pathD}
              fill="none"
              stroke="#4f46e5"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Proxy Bar Charts (small background bars representing attempted proxies) */}
            {points.map((pt, i) => {
              const barHeight = (pt.proxiesBlocked / 30) * chartHeight; // relative height scale
              const barWidth = 14;
              return (
                <rect
                  key={`proxy-${i}`}
                  x={pt.x - barWidth / 2}
                  y={height - padding - barHeight}
                  width={barWidth}
                  height={barHeight}
                  fill="#f43f5e"
                  opacity={hoveredIdx === i ? "0.4" : "0.2"}
                  rx="3"
                  className="transition-all duration-200"
                />
              );
            })}

            {/* Data Points / Interaction Hotspots */}
            {points.map((pt, i) => (
              <g
                key={`pt-${i}`}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {/* Large transparent interaction target */}
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />

                {/* Visible node circle */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredIdx === i ? "6" : "4"}
                  fill={hoveredIdx === i ? "#6366f1" : "#4f46e5"}
                  stroke="#ffffff"
                  strokeWidth="2"
                  className="transition-all duration-200"
                />
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* Tooltip Overlay */}
      <div className="h-10 mt-2 flex items-center justify-center">
        {hoveredIdx !== null ? (
          <div className="bg-slate-900 text-xs px-3 py-1.5 rounded-xl flex items-center space-x-4 shadow-lg text-slate-100">
            <span className="font-semibold text-indigo-300">{data[hoveredIdx].day}:</span>
            <span>
              Attendance: <strong className="text-white">{data[hoveredIdx].attendanceRate}%</strong> ({data[hoveredIdx].actual}/{data[hoveredIdx].expected})
            </span>
            <span>
              Proxies Intercepted: <strong className="text-rose-300 font-bold">{data[hoveredIdx].proxiesBlocked}</strong>
            </span>
          </div>
        ) : (
          <p className="text-slate-400 text-xs italic font-medium">
            Hover points to inspect fine-grained daily verification logs
          </p>
        )}
      </div>
    </div>
  );
};

// 2. Proxy Mitigation breakdown: Donut SVG Chart
interface ProxyDonutChartProps {
  data: ProxyByLayer[];
}

export const ProxyDonutChart: React.FC<ProxyDonutChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const total = data.reduce((sum, item) => sum + item.value, 0);

  // Donut metrics
  const radius = 50;
  const strokeWidth = 14;
  const circ = 2 * Math.PI * radius;

  let currentAngle = 0;

  return (
    <div className="relative bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between h-full shadow-sm hover:border-slate-300 transition-all duration-300">
      <div>
        <h3 className="text-xs font-bold text-slate-700 tracking-wider uppercase mb-4 font-sans">
          Blocked Proxies by AI & WiFi Layer
        </h3>

        <div className="flex flex-col sm:flex-row items-center justify-center space-y-6 sm:space-y-0 sm:space-x-8 my-4">
          <div className="relative w-32 h-32 flex items-center justify-center">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
              {data.map((item, idx) => {
                const percentage = total > 0 ? item.value / total : 0;
                const strokeLength = percentage * circ;
                const strokeOffset = circ - strokeLength;
                const dashArray = `${strokeLength} ${circ}`;

                // Calculate dash offset cumulatively
                const strokeDashOffset = -currentAngle;
                currentAngle += strokeLength;

                const isHovered = hoveredIdx === idx;

                return (
                  <circle
                    key={idx}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="transparent"
                    stroke={item.color === "#14b8a6" || item.color === "#2dd4bf" ? "#4f46e5" : item.color === "#3b82f6" ? "#6366f1" : item.color}
                    strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                    strokeDasharray={dashArray}
                    strokeDashoffset={strokeDashOffset}
                    strokeLinecap="round"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer transition-all duration-200"
                    opacity={hoveredIdx === null || isHovered ? "1" : "0.5"}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-bold font-mono text-slate-800">{total}</span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider">Blocked</span>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 w-full">
            {data.map((item, idx) => {
              const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
              const isHovered = hoveredIdx === idx;
              const colorDisplay = item.color === "#14b8a6" || item.color === "#2dd4bf" ? "#4f46e5" : item.color === "#3b82f6" ? "#6366f1" : item.color;
              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`p-1.5 rounded-lg transition-all duration-200 cursor-pointer ${
                    isHovered ? "bg-slate-100" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center">
                      <span
                        className="w-2.5 h-2.5 rounded-full mr-2 inline-block"
                        style={{ backgroundColor: colorDisplay }}
                      ></span>
                      <span className="text-slate-600 font-medium">{item.name}</span>
                    </div>
                    <span className="font-mono font-bold text-slate-800">
                      {item.value} <span className="text-[10px] text-slate-400">({pct}%)</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4 mt-2">
        <p className="text-[11px] text-slate-500 leading-relaxed">
          ⚡ <strong>Security Insight:</strong> The most critical threat vector stopped was{" "}
          <strong className="text-indigo-600">
            {data.reduce((max, cur) => (cur.value > max.value ? cur : max), data[0]).name}
          </strong>{" "}
          constituting{" "}
          {Math.round(
            (data.reduce((max, cur) => (cur.value > max.value ? cur : max), data[0]).value / total) *
              100
          )}
          % of unauthorized check-in attempts.
        </p>
      </div>
    </div>
  );
};

// 3. Subject Comparison Bar Chart
interface SubjectBarChartProps {
  data: SubjectComparison[];
}

export const SubjectBarChart: React.FC<SubjectBarChartProps> = ({ data }) => {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between h-full shadow-sm hover:border-slate-300 transition-all duration-300">
      <div>
        <h3 className="text-xs font-bold text-slate-700 tracking-wider uppercase mb-5 font-sans">
          Course Engagement comparison
        </h3>

        <div className="space-y-4">
          {data.map((item, idx) => {
            const isLow = item.rate < 75;
            return (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-semibold">{item.subject}</span>
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] text-slate-400">({item.activeStudents} active students)</span>
                    <span
                      className={`font-mono font-bold ${
                        isLow ? "text-rose-500" : item.rate >= 85 ? "text-indigo-600" : "text-emerald-600"
                      }`}
                    >
                      {item.rate}%
                    </span>
                  </div>
                </div>
                {/* Bar */}
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isLow
                        ? "bg-gradient-to-r from-rose-400 to-rose-500"
                        : item.rate >= 85
                        ? "bg-gradient-to-r from-indigo-500 to-indigo-600"
                        : "bg-gradient-to-r from-emerald-500 to-emerald-600"
                    }`}
                    style={{ width: `${item.rate}%` }}
                  ></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4 mt-6">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>Target threshold: <strong className="text-indigo-600 font-semibold font-mono">75%</strong></span>
          <span className="flex items-center">
            <span className="w-2 h-2 rounded-full bg-rose-500 mr-1.5 inline-block"></span>
            Needs Attention (Sub-75%)
          </span>
        </div>
      </div>
    </div>
  );
};
