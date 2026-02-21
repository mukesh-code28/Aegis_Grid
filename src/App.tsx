import React, { useState, useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import annotationPlugin from 'chartjs-plugin-annotation';

// Register ChartJS modules
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  annotationPlugin
);

// --- Constants & Types ---
const POLL_MS = 1000;
const MAX_PTS = 60;
const SOLAR_MAX = 800;
const WIND_MAX = 600;
const DEMAND_MAX = 2000;

interface Sector {
  name: string;
  demand_kw: number;
  active: boolean;
  tier: number;
}

interface TelemetryAction {
  type: 'crit' | 'warn' | 'shed' | 'dispatch' | 'sanitize' | 'info';
  msg: string;
}

interface TelemetryData {
  timestamp: string;
  frequency_hz: number;
  corrected_frequency_hz: number;
  rocof_hz_s: number;
  zone: 'SAFE' | 'WARNING' | 'CRITICAL';
  battery_soc_pct: number;
  battery_dispatch_kw: number;
  solar_kw: number;
  wind_kw: number;
  sectors: Record<string, Sector>;
  actions: TelemetryAction[];
}

interface LogEntry {
  ts: string;
  msg: string;
  type: TelemetryAction['type'];
}

// --- App Component ---
function App() {
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [freqHistory, setFreqHistory] = useState<number[]>(Array(MAX_PTS).fill(50));
  const [rocofHistory, setRocofHistory] = useState<number[]>(Array(MAX_PTS).fill(0));
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [useMock, setUseMock] = useState(true);
  const [clock, setClock] = useState('00:00:00');
  
  const mockTRef = useRef(0);
  const prevFRef = useRef(50);
  const freqChartRef = useRef<any>(null);
  const rocofChartRef = useRef<any>(null);
  const canvasFreqRef = useRef<HTMLCanvasElement>(null);
  const canvasRocofRef = useRef<HTMLCanvasElement>(null);

  // --- Mock Engine ---
  const mockScenario = (t: number): TelemetryData => {
    const phase = Math.floor(t / 60) % 5;
    let base = 50;
    if (phase === 0) base = 50 + Math.sin(t * 0.2) * 0.15;
    else if (phase === 1) base = 50 - (t % 60) * 0.008 + Math.random() * 0.05;
    else if (phase === 2) base = 49.55 + Math.sin(t * 0.5) * 0.08;
    else if (phase === 3) base = 50 + Math.sin(t * 0.15) * 0.25;
    else base = 49.85 + Math.random() * 0.3;

    const glitch = Math.random() < 0.03;
    const raw = glitch ? (Math.random() > 0.5 ? 999.9 : 0.0) : parseFloat((base + (Math.random() - 0.5) * 0.04).toFixed(4));
    const corrected = parseFloat(base.toFixed(4));

    const soc = Math.max(15, Math.min(98, 70 + Math.sin(t * 0.05) * 20));
    const dispatch = corrected < 49.8 ? (49.8 - corrected) * 800 : 0;
    const dt = 1.0;
    const rocof = parseFloat(((corrected - prevFRef.current) / dt).toFixed(4));

    const zone = corrected < 49.5 || corrected > 50.5 ? 'CRITICAL'
      : (corrected < 49.8 || corrected > 50.2 || Math.abs(rocof) > 0.5) ? 'WARNING'
        : 'SAFE';

    const s1 = 180 + Math.random() * 10;
    const s2 = corrected > 49.4 ? 320 + Math.random() * 30 : 0;
    const s3 = corrected > 49.3 ? 580 + Math.random() * 40 : 0;
    const s4 = corrected > 49.35 ? 210 + Math.random() * 15 : 0;
    const s5 = corrected > 49.45 ? 275 + Math.random() * 25 : 0;

    const actions: TelemetryAction[] = [];
    if (glitch) actions.push({ type: 'sanitize', msg: `Glitch value ${raw} Hz filtered → corrected ${corrected} Hz` });
    if (Math.abs(rocof) > 0.5) actions.push({ type: 'crit', msg: `RoCoF = ${rocof} Hz/s → Crisis detected` });
    if (corrected < 49.6 && s2 === 0) actions.push({ type: 'shed', msg: `Shedding Sector 2 (Residential) — f=${corrected} Hz` });
    if (corrected < 49.4 && s3 === 0) actions.push({ type: 'shed', msg: `Shedding Sector 3 (Industrial) — f=${corrected} Hz` });
    if (dispatch > 0) actions.push({ type: 'dispatch', msg: `Battery dispatch ${Math.round(dispatch)} kW → stabilizing` });

    return {
      timestamp: new Date().toISOString(),
      frequency_hz: raw,
      corrected_frequency_hz: corrected,
      rocof_hz_s: rocof,
      zone: zone as any,
      battery_soc_pct: soc,
      battery_dispatch_kw: dispatch,
      solar_kw: Math.max(0, 450 + Math.sin(t * 0.04) * 200 + Math.random() * 30),
      wind_kw: Math.max(0, 320 + Math.sin(t * 0.07 + 1) * 150 + Math.random() * 20),
      sectors: {
        sector_1: { name: 'HOSPITAL', demand_kw: s1, active: true, tier: 1 },
        sector_2: { name: 'RESIDENTIAL', demand_kw: s2, active: s2 > 0, tier: 4 },
        sector_3: { name: 'INDUSTRIAL', demand_kw: s3, active: s3 > 0, tier: 3 },
        sector_4: { name: 'TRANSIT', demand_kw: s4, active: s4 > 0, tier: 2 },
        sector_5: { name: 'COMMERCIAL', demand_kw: s5, active: s5 > 0, tier: 3 },
      },
      actions
    };
  };

  // --- Clock Effect ---
  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date().toLocaleTimeString('en-US', { hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // --- Telemetry Effect ---
  useEffect(() => {
    const poll = async () => {
      let data: TelemetryData;
      try {
        const res = await fetch('http://localhost:8000/api/telemetry', { signal: AbortSignal.timeout(800) });
        if (!res.ok) throw new Error();
        const rawBody = await res.json();
        setUseMock(false);
        data = {
          timestamp: rawBody.timestamp || new Date().toISOString(),
          frequency_hz: rawBody.frequency_hz ?? rawBody.raw_frequency ?? 50,
          corrected_frequency_hz: rawBody.corrected_frequency_hz ?? rawBody.corrected_frequency ?? 50,
          rocof_hz_s: rawBody.rocof_hz_s ?? rawBody.rocof ?? 0,
          zone: (rawBody.zone ?? 'SAFE') as any,
          battery_soc_pct: rawBody.battery_soc_pct ?? rawBody.battery_soc ?? 50,
          battery_dispatch_kw: rawBody.battery_dispatch_kw ?? rawBody.battery_dispatch ?? 0,
          solar_kw: rawBody.solar_kw ?? 0,
          wind_kw: rawBody.wind_kw ?? 0,
          sectors: rawBody.sectors ?? {},
          actions: rawBody.actions ?? rawBody.audit_log ?? []
        };
      } catch (e) {
        setUseMock(true);
        mockTRef.current++;
        data = mockScenario(mockTRef.current);
      }

      setTelemetry(data);
      prevFRef.current = data.corrected_frequency_hz;

      // Update History Arrays
      setFreqHistory(prev => {
        const next = [...prev.slice(1), data.corrected_frequency_hz];
        return next;
      });
      setRocofHistory(prev => {
        const next = [...prev.slice(1), data.rocof_hz_s];
        return next;
      });

      // Update Logs
      if (data.actions && data.actions.length) {
        setLogs(prev => {
          const newEntries: LogEntry[] = data.actions.map(a => ({
            ts: data.timestamp,
            msg: a.msg,
            type: a.type
          }));
          return [...newEntries, ...prev].slice(0, 80);
        });
      }
    };

    poll();
    const interval = setInterval(poll, POLL_MS);
    return () => clearInterval(interval);
  }, []);

  // --- Chart Initialization ---
  useEffect(() => {
    if (canvasFreqRef.current && !freqChartRef.current) {
      freqChartRef.current = new ChartJS(canvasFreqRef.current, {
        type: 'line',
        data: {
          labels: Array(MAX_PTS).fill(''),
          datasets: [
            {
              label: 'Corrected',
              data: Array(MAX_PTS).fill(50),
              borderColor: '#00ff88',
              borderWidth: 2,
              fill: true,
              backgroundColor: '#00ff8808',
              tension: 0.3,
              pointRadius: 0
            },
            {
              label: 'Raw',
              data: Array(MAX_PTS).fill(null),
              borderColor: '#2a4060',
              borderWidth: 1,
              fill: false,
              tension: 0.3,
              pointRadius: 0,
              borderDash: [2, 4]
            },
          ]
        },
        options: {
          animation: false,
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { display: false },
            y: {
              min: 49,
              max: 51,
              grid: { color: '#0f2040', lineWidth: 0.5 },
              ticks: {
                color: '#2a4060',
                font: { family: 'Share Tech Mono', size: 8 },
                callback: (v: any) => v.toFixed(1) + ' Hz'
              },
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: { enabled: false },
            annotation: {
              annotations: {
                safe1: { type: 'line', yMin: 49.8, yMax: 49.8, borderColor: '#00ff8844', borderWidth: 1, borderDash: [4, 4] },
                safe2: { type: 'line', yMin: 50.2, yMax: 50.2, borderColor: '#00ff8844', borderWidth: 1, borderDash: [4, 4] },
                crit1: { type: 'line', yMin: 49.5, yMax: 49.5, borderColor: '#ff224444', borderWidth: 1, borderDash: [2, 4] },
                crit2: { type: 'line', yMin: 50.5, yMax: 50.5, borderColor: '#ff224444', borderWidth: 1, borderDash: [2, 4] },
              }
            }
          }
        }
      });
    }

    if (canvasRocofRef.current && !rocofChartRef.current) {
      rocofChartRef.current = new ChartJS(canvasRocofRef.current, {
        type: 'line',
        data: {
          labels: Array(MAX_PTS).fill(''),
          datasets: [{
            label: 'RoCoF',
            data: Array(MAX_PTS).fill(0),
            borderColor: '#ffaa00',
            borderWidth: 2,
            fill: true,
            backgroundColor: '#ffaa0010',
            tension: 0.2,
            pointRadius: 0
          }]
        },
        options: {
          animation: false,
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { display: false },
            y: {
              min: -1,
              max: 1,
              grid: { color: '#0f2040', lineWidth: 0.5 },
              ticks: {
                color: '#2a4060',
                font: { family: 'Share Tech Mono', size: 8 },
                callback: (v: any) => v.toFixed(1)
              },
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: { enabled: false },
            annotation: {
              annotations: {
                zero: { type: 'line', yMin: 0, yMax: 0, borderColor: '#1a3060', borderWidth: 1 },
                rocofCrit1: { type: 'line', yMin: -0.5, yMax: -0.5, borderColor: '#ff224466', borderWidth: 1, borderDash: [3, 3] },
                rocofCrit2: { type: 'line', yMin: 0.5, yMax: 0.5, borderColor: '#ff224466', borderWidth: 1, borderDash: [3, 3] },
              }
            }
          }
        }
      });
    }
  }, []);

  // --- Chart Update Effect ---
  useEffect(() => {
    if (freqChartRef.current && telemetry) {
      freqChartRef.current.data.datasets[0].data = freqHistory;
      freqChartRef.current.data.datasets[1].data = freqHistory.map((v, i) => i === freqHistory.length - 1 ? telemetry.frequency_hz : null);
      const zColor = telemetry.zone === 'SAFE' ? '#00ff88' : telemetry.zone === 'WARNING' ? '#ffaa00' : '#ff2244';
      freqChartRef.current.data.datasets[0].borderColor = zColor;
      freqChartRef.current.update('none');
    }
    if (rocofChartRef.current && telemetry) {
      rocofChartRef.current.data.datasets[0].data = rocofHistory;
      const rocofColor = Math.abs(telemetry.rocof_hz_s) > 0.5 ? '#ff2244' : Math.abs(telemetry.rocof_hz_s) > 0.3 ? '#ffaa00' : '#00ff88';
      rocofChartRef.current.data.datasets[0].borderColor = rocofColor;
      rocofChartRef.current.update('none');
    }
  }, [freqHistory, rocofHistory, telemetry]);

  // --- SVG Gauge Rendering ---
  const renderGauge = () => {
    if (!telemetry) return null;
    const freq = telemetry.corrected_frequency_hz;
    const zone = telemetry.zone;
    
    const cx = 100, cy = 120, r = 78;
    const MIN = 48, MAX = 52;
    const pctVal = (v: number) => Math.max(0, Math.min(1, (v - MIN) / (MAX - MIN)));
    const ang = (v: number) => -135 + pctVal(v) * 270;
    const polar = (cx: number, cy: number, r: number, deg: number) => {
      const rad = (deg - 90) * Math.PI / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    };
    const arcPath = (cx: number, cy: number, r: number, a1: number, a2: number) => {
      const s = polar(cx, cy, r, a1), e = polar(cx, cy, r, a2);
      const lg = Math.abs(a2 - a1) > 180 ? 1 : 0;
      return `M${s[0].toFixed(2)},${s[1].toFixed(2)}A${r},${r},0,${lg},1,${e[0].toFixed(2)},${e[1].toFixed(2)}`;
    };

    const zoneColor = zone === 'SAFE' ? '#00ff88' : zone === 'WARNING' ? '#ffaa00' : '#ff2244';
    const needleA = ang(Math.max(MIN, Math.min(MAX, freq)));
    const [nx, ny] = polar(cx, cy, 65, needleA);

    return (
      <svg className="gauge" viewBox="0 0 200 160">
        <defs>
          <filter id="glow"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <path d={arcPath(cx, cy, r, -135, -80)} fill="none" stroke="#ff2244" strokeWidth="8" opacity=".2"/>
        <path d={arcPath(cx, cy, r, -80, -45)}  fill="none" stroke="#ffaa00" strokeWidth="8" opacity=".2"/>
        <path d={arcPath(cx, cy, r, -45, -15)}  fill="none" stroke="#ffaa00" strokeWidth="8" opacity=".15"/>
        <path d={arcPath(cx, cy, r, -15, 15)}   fill="none" stroke="#00ff88" strokeWidth="8" opacity=".25"/>
        <path d={arcPath(cx, cy, r, 15, 45)}    fill="none" stroke="#ffaa00" strokeWidth="8" opacity=".15"/>
        <path d={arcPath(cx, cy, r, 45, 80)}    fill="none" stroke="#ffaa00" strokeWidth="8" opacity=".2"/>
        <path d={arcPath(cx, cy, r, 80, 135)}   fill="none" stroke="#ff2244" strokeWidth="8" opacity=".2"/>
        
        <path d={arcPath(cx, cy, r, -135, needleA)} fill="none" stroke={zoneColor} strokeWidth="3" filter="url(#glow)"/>
        
        {[48, 48.5, 49, 49.5, 49.8, 50, 50.2, 50.5, 51, 51.5, 52].map(v => {
          const a = ang(v);
          const major = [48, 49, 50, 51, 52].includes(v);
          const [x1, y1] = polar(cx, cy, r - (major ? 10 : 5), a);
          const [x2, y2] = polar(cx, cy, r + (major ? 2 : 0), a);
          return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} stroke={major ? '#2a4060' : '#152030'} strokeWidth={major ? 1.5 : 0.8}/>;
        })}
        
        {[48, 49, 50, 51, 52].map(v => {
          const a = ang(v);
          const [lx, ly] = polar(cx, cy, r - 20, a);
          return <text key={v} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fill="#2a4060" fontSize="7" fontFamily="Share Tech Mono">{v}</text>;
        })}
        
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={zoneColor} strokeWidth="2.5" strokeLinecap="round" filter="url(#glow)"/>
        <circle cx={cx} cy={cy} r="6" fill={zoneColor} filter="url(#glow)"/>
        <circle cx={cx} cy={cy} r="3" fill="#040810"/>
        <text x={cx} y={cy + 28} textAnchor="middle" fill={zoneColor} fontSize="11" fontFamily="Share Tech Mono,monospace">{zone}</text>
      </svg>
    );
  };

  if (!telemetry) return <div style={{color:'var(--blue)', padding: 20}}>INITIALIZING AEGIS GRID...</div>;

  const totalDemand = Object.values(telemetry.sectors).reduce((a, s) => a + (s.active ? s.demand_kw : 0), 0);
  const zColor = telemetry.zone === 'SAFE' ? 'var(--safe)' : telemetry.zone === 'WARNING' ? 'var(--warn)' : 'var(--crit)';
  const rocofColor = Math.abs(telemetry.rocof_hz_s) > 0.5 ? 'var(--crit)' : Math.abs(telemetry.rocof_hz_s) > 0.3 ? 'var(--warn)' : 'var(--safe)';

  return (
    <>
      {/* BLACKOUT OVERLAY */}
      <div id="blackout-overlay" className={telemetry.corrected_frequency_hz <= 48 ? 'active' : ''}>
        <div className="bo-text">⚡ BLACKOUT</div>
        <div className="bo-sub">FREQUENCY BELOW 48 Hz — GRID COLLAPSED</div>
        <div className="bo-sub" style={{marginTop:10, color:'#888'}}>INITIATING EMERGENCY RESTART SEQUENCE...</div>
      </div>

      {/* HEADER */}
      <div id="header">
        <div>
          <div className="logo">AEGIS <span>GRID</span></div>
          <div className="tagline">REAL-TIME STABILITY CONTROLLER v2.4</div>
        </div>
        <div 
          id="zone-badge" 
          className={`zone-badge ${telemetry.zone === 'CRITICAL' ? 'crit-blink' : ''}`}
          style={{
            borderColor: zColor,
            color: zColor,
            boxShadow: telemetry.zone === 'CRITICAL' ? '0 0 20px #ff224488' : 'none'
          }}
        >
          ── {telemetry.zone} ──
        </div>
        <div className="hdr-right">
          <div id="conn-badge" className={`conn-badge ${useMock ? 'mock' : 'live'}`}>
            ◉ {useMock ? 'MOCK MODE' : 'LIVE'}
          </div>
          <div id="sys-clock">{clock}</div>
        </div>
      </div>

      {/* MAIN */}
      <div id="main">
        {/* LEFT: GAUGE */}
        <div className="panel" id="left">
          <div className="ph"><div className="ph-dot"></div>FREQUENCY MONITOR</div>
          <div id="gauge-wrap">{renderGauge()}</div>
          <div id="freq-readout">
            <div className="big-hz" style={{ color: zColor, textShadow: `0 0 20px ${zColor}88` }}>
              {telemetry.corrected_frequency_hz.toFixed(3)}
            </div>
            <div className="hz-label">HERTZ</div>
            <div className="sub-row">
              <div className="sub-val">
                <div className="sv-label">RAW</div>
                <div className="sv-num" style={{color:'var(--dim)'}}>{telemetry.frequency_hz.toFixed(3)}</div>
              </div>
              <div className="sub-val">
                <div className="sv-label">CORRECTED</div>
                <div className="sv-num" style={{color:'var(--blue)'}}>{telemetry.corrected_frequency_hz.toFixed(3)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER: CHARTS */}
        <div className="panel" id="center">
          <div id="chart-freq">
            <div className="ph"><div className="ph-dot"></div>FREQUENCY TREND — LAST 60s</div>
            <div className="chart-area"><canvas ref={canvasFreqRef} className="chart"></canvas></div>
          </div>
          <div style={{height:1, background:'var(--border)'}}></div>
          <div id="chart-rocof">
            <div className="ph">
              <div className="ph-dot" style={{background:'var(--warn)', boxShadow:'var(--glow-w)'}}></div>
              RoCoF — RATE OF CHANGE OF FREQUENCY
              <span className="rocof-big" style={{marginLeft:'auto', color: rocofColor}}>
                {(telemetry.rocof_hz_s >= 0 ? '+' : '') + telemetry.rocof_hz_s.toFixed(4)}
              </span>
              <span style={{fontFamily:'Share Tech Mono,monospace', fontSize:10, color:'var(--dim)', marginLeft: 4}}>Hz/s</span>
              <span className="rocof-arrow" style={{color: rocofColor, marginLeft: 8}}>
                {telemetry.rocof_hz_s > 0.1 ? '↑' : telemetry.rocof_hz_s < -0.1 ? '↓' : '→'}
              </span>
            </div>
            <div className="chart-area"><canvas ref={canvasRocofRef} className="chart"></canvas></div>
          </div>
        </div>

        {/* RIGHT: BATTERY + ENERGY */}
        <div className="panel" id="right">
          <div id="bat-panel">
            <div className="ph"><div className="ph-dot" style={{background:'var(--safe)', boxShadow:'var(--glow-s)'}}></div>ESS BATTERY STATUS</div>
            <div className="bat-body">
              <div style={{position:'relative'}}>
                <div className="bat-tip"></div>
                <div className="bat-vis">
                  <div 
                    className="bat-fill" 
                    style={{
                      height: `${telemetry.battery_soc_pct}%`,
                      background: `linear-gradient(0deg, ${telemetry.battery_soc_pct < 25 ? '#ff2244' : telemetry.battery_soc_pct < 50 ? '#ffaa00' : '#00ff88'}cc, ${telemetry.battery_soc_pct < 25 ? '#ff2244' : telemetry.battery_soc_pct < 50 ? '#ffaa00' : '#00ff88'}44)`
                    }}
                  ></div>
                  <div className="bat-pct">{Math.round(telemetry.battery_soc_pct)}%</div>
                </div>
              </div>
              <div className="bat-dispatch">
                {Math.round(telemetry.battery_dispatch_kw).toLocaleString()} <span>kW DISPATCH</span>
              </div>
            </div>
          </div>
          <div style={{height:1, background:'var(--border)'}}></div>
          <div id="energy-panel">
            <div className="ph"><div className="ph-dot" style={{background:'#ffdd00', boxShadow:'0 0 8px #ffdd0066'}}></div>RENEWABLE SOURCES</div>
            <div className="energy-meters">
              <div className="em-row">
                <div className="em-label"><span>☀ SOLAR</span><span>{Math.round(telemetry.solar_kw)} kW</span></div>
                <div className="em-bar-bg">
                  <div className="em-bar" style={{background:'linear-gradient(90deg,#ff8800,#ffdd00)', width: `${Math.min(100, (telemetry.solar_kw / SOLAR_MAX) * 100)}%`}}></div>
                </div>
              </div>
              <div className="em-row">
                <div className="em-label"><span>⟃ WIND</span><span>{Math.round(telemetry.wind_kw)} kW</span></div>
                <div className="em-bar-bg">
                  <div className="em-bar" style={{background:'linear-gradient(90deg,#0088ff,#00ccff)', width: `${Math.min(100, (telemetry.wind_kw / WIND_MAX) * 100)}%`}}></div>
                </div>
              </div>
              <div className="em-row" style={{marginTop:6}}>
                <div className="em-label"><span>⚡ TOTAL DEMAND</span><span>{Math.round(totalDemand).toLocaleString()} kW</span></div>
                <div className="em-bar-bg">
                  <div className="em-bar" style={{background:'linear-gradient(90deg,var(--crit),var(--warn))', width: `${Math.min(100, (totalDemand / DEMAND_MAX) * 100)}%`}}></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM */}
        <div id="bottom">
          {/* SECTORS */}
          <div className="panel" id="sectors-panel">
            <div className="ph"><div className="ph-dot"></div>LOAD SECTOR STATUS — HIERARCHICAL SHEDDING CONTROL</div>
            <div id="sectors-grid">
              {Object.entries(telemetry.sectors).map(([key, s]) => {
                const isHosp = s.name === 'HOSPITAL';
                const col = isHosp ? 'var(--blue)' : s.active ? 'var(--safe)' : 'var(--crit)';
                return (
                  <div key={key} className={`sector-card ${isHosp ? 'hospital' : s.active ? 'active' : 'shed'}`}>
                    <div className="sc-indicator" style={{background: col, boxShadow: `0 0 6px ${col}`}}></div>
                    <div className="sc-name" style={{color: col}}>{s.name}</div>
                    <div className="sc-tier">TIER {s.tier} {isHosp ? '— PROTECTED' : ''}</div>
                    <div>
                      <div className="sc-demand" style={{color: col}}>{s.active ? Math.round(s.demand_kw) : 0}</div>
                      <div className="sc-unit">kW</div>
                    </div>
                    <div className={`sc-status ${s.active ? 'on' : 'off'}`}>
                      {isHosp ? 'PROTECTED' : s.active ? 'ONLINE' : 'SHED'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* AUDIT LOG */}
          <div className="panel" id="log-panel">
            <div className="ph"><div className="ph-dot" style={{background:'var(--crit)', boxShadow:'var(--glow-c)'}}></div>AUDIT LOG</div>
            <div id="log-list">
              {logs.map((log, i) => (
                <div key={log.ts + i} className="log-entry">
                  <span className="log-ts">{new Date(log.ts).toLocaleTimeString('en-US', { hour12: false })}</span>
                  <span className={`log-msg ${log.type === 'crit' || log.type === 'shed' ? (log.type === 'crit' ? 'crit' : 'warn') : log.type === 'sanitize' ? 'warn' : log.type}`}>{log.msg}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default App;
