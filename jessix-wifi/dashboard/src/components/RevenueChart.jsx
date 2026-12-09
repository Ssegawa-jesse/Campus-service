import { useEffect, useRef, useState } from 'react';
import { ugx } from './ui';

/**
 * Daily revenue for the last 14 days: single-series bar chart.
 * One series -> no legend; hover / focus a bar for the exact value; table view for accessibility.
 */
export default function RevenueChart({ data }) {
  const [hover, setHover] = useState(null);
  const [asTable, setAsTable] = useState(false);
  const wrapRef = useRef(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [asTable]);
  const H = 220;
  const pad = { top: 16, right: 8, bottom: 26, left: 56 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(...data.map((d) => d.revenue), 0));
  const slot = innerW / data.length;
  const barW = Math.min(36, Math.max(4, slot * 0.6));
  const y = (v) => pad.top + innerH - (v / max) * innerH;
  const ticks = [0, max / 2, max];
  const total = data.reduce((s, d) => s + d.revenue, 0);
  const label = (day) => new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  return (
    <div className="card chart-card">
      <div className="card-head">
        <div>
          <h2>Revenue, last 14 days</h2>
          <p className="muted small">{ugx(total)} in total</p>
        </div>
        <button className="btn ghost small" onClick={() => setAsTable((t) => !t)}>{asTable ? 'Show chart' : 'Show table'}</button>
      </div>
      {asTable ? (
        <table className="table compact">
          <thead><tr><th>Day</th><th className="num">Sales</th><th className="num">Revenue</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.day}><td>{label(d.day)}</td><td className="num">{d.sales}</td><td className="num">{ugx(d.revenue)}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="chart-wrap" ref={wrapRef}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Daily revenue, ${ugx(total)} over 14 days`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} className="grid" />
                <text x={pad.left - 8} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">{short(t)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = pad.left + i * slot + (slot - barW) / 2;
              const h = Math.max(0, y(0) - y(d.revenue));
              return (
                <g
                  key={d.day}
                  tabIndex={0}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                >
                  {/* hit target is the whole column, bigger than the bar */}
                  <rect x={pad.left + i * slot} y={pad.top} width={slot} height={innerH} fill="transparent" />
                  {h > 0 && <path d={roundedTop(x, y(d.revenue), barW, h, Math.min(4, barW / 2, h))} className={`bar ${hover === i ? 'active' : ''}`} />}
                  {(slot >= 44 || i % 2 === 1) && (
                    <text x={x + barW / 2} y={H - 8} className="axis" textAnchor="middle">{label(d.day)}</text>
                  )}
                </g>
              );
            })}
            <line x1={pad.left} x2={W - pad.right} y1={y(0)} y2={y(0)} className="baseline" />
          </svg>
          {hover !== null && (
            <div
              className="tooltip"
              style={{ left: `${((pad.left + hover * slot + slot / 2) / W) * 100}%`, top: `${(y(data[hover].revenue) / H) * 100}%` }}
            >
              <strong>{label(data[hover].day)}</strong>
              <span>{ugx(data[hover].revenue)}</span>
              <span className="muted">{data[hover].sales} sale{data[hover].sales === 1 ? '' : 's'}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function niceMax(v) {
  if (v <= 0) return 1000;
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 3, 4, 5, 6, 8, 10]) if (m * mag >= v) return m * mag;
  return 10 * mag;
}

function short(v) {
  if (v >= 1e6) return `${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(v % 1e3 ? 1 : 0)}K`;
  return String(v);
}

/** Bar path with rounded top corners and a square base on the baseline. */
function roundedTop(x, top, w, h, r) {
  return `M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${top + h} Z`;
}
