import { useState, useEffect, useRef } from 'react'
import {
    LineChart, AreaChart, Line, Area,
    XAxis, YAxis, CartesianGrid,
    ReferenceLine, ResponsiveContainer
} from 'recharts'

// ─── Zone / Color helpers ────────────────────────────────────────────────────
const getZone = (action) => {
    if (action === 'Emergency Load Shedding') return 'CRITICAL'
    if (action === 'Load Shedding') return 'CRITICAL'
    if (action === 'Battery Injection') return 'WARNING'
    if (action === 'Battery Charging') return 'INFO'
    return 'SAFE'
}

const zColor = (action) => {
    const z = getZone(action)
    if (z === 'CRITICAL') return '#ff2244'
    if (z === 'WARNING') return '#ffaa00'
    if (z === 'INFO') return '#00aaff'
    return '#00ff88'
}

const rColor = (rocof) => {
    const abs = Math.abs(rocof ?? 0)
    if (abs > 0.5) return '#ff2244'
    if (abs > 0.3) return '#ffaa00'
    return '#00ff88'
}

const batColor = (soc) => {
    if (soc < 25) return '#ff2244'
    if (soc < 50) return '#ffaa00'
    return '#00ff88'
}

// ─── PanelHeader ─────────────────────────────────────────────────────────────
function PanelHeader({ children, dotColor = '#00aaff' }) {
    return (
        <div style={{
            fontFamily: "'Times New Roman', Times, serif", fontSize: 9, fontWeight: 700,
            letterSpacing: 3, color: '#2a4060', padding: '10px 14px 6px',
            borderBottom: '1px solid #0f2040',
            display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0,
        }}>
            <div className="pulse-dot" style={{
                width: 6, height: 6, borderRadius: '50%',
                background: dotColor, boxShadow: `0 0 8px ${dotColor}`
            }} />
            {children}
        </div>
    )
}

// ─── FrequencyGauge ───────────────────────────────────────────────────────────
function FrequencyGauge({ freq, action }) {
    const cx = 100, cy = 115, r = 72, MIN = 48, MAX = 52
    const pct = v => Math.min(1, Math.max(0, (v - MIN) / (MAX - MIN)))
    const ang = v => -135 + pct(v) * 270
    const polar = (pcx, pcy, pr, deg) => {
        const rad = (deg - 90) * Math.PI / 180
        return [pcx + pr * Math.cos(rad), pcy + pr * Math.sin(rad)]
    }
    const arc = (a1, a2) => {
        const [sx, sy] = polar(cx, cy, r, a1)
        const [ex, ey] = polar(cx, cy, r, a2)
        const lg = Math.abs(a2 - a1) > 180 ? 1 : 0
        return `M${sx.toFixed(2)},${sy.toFixed(2)}A${r},${r},0,${lg},1,${ex.toFixed(2)},${ey.toFixed(2)}`
    }

    const safeFreq = freq ?? 50
    const needleA = ang(Math.min(MAX, Math.max(MIN, safeFreq)))
    const [nx, ny] = polar(cx, cy, 62, needleA)
    const zc = zColor(action)
    const zone = getZone(action)

    const ticks = [48, 48.5, 49, 49.5, 49.8, 50, 50.2, 50.5, 51, 51.5, 52]
    const labels = [48, 49, 50, 51, 52]

    return (
        <svg viewBox="0 0 200 160" style={{ width: '100%', maxWidth: 220 }}>
            <defs>
                <filter id="glow-g">
                    <feGaussianBlur stdDeviation="2" result="b" />
                    <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
            </defs>

            {/* Background zone arcs */}
            <path d={arc(-135, -80)} fill="none" stroke="#ff2244" strokeWidth="8" opacity=".2" />
            <path d={arc(-80, -45)} fill="none" stroke="#ffaa00" strokeWidth="8" opacity=".2" />
            <path d={arc(-45, -15)} fill="none" stroke="#ffaa00" strokeWidth="8" opacity=".15" />
            <path d={arc(-15, 15)} fill="none" stroke="#00ff88" strokeWidth="8" opacity=".25" />
            <path d={arc(15, 45)} fill="none" stroke="#ffaa00" strokeWidth="8" opacity=".15" />
            <path d={arc(45, 80)} fill="none" stroke="#ffaa00" strokeWidth="8" opacity=".2" />
            <path d={arc(80, 135)} fill="none" stroke="#ff2244" strokeWidth="8" opacity=".2" />

            {/* Active arc */}
            <path d={arc(-135, needleA)} fill="none" stroke={zc} strokeWidth="3" filter="url(#glow-g)" />

            {/* Tick marks */}
            {ticks.map(v => {
                const a = ang(v)
                const major = labels.includes(v)
                const [x1, y1] = polar(cx, cy, r - (major ? 10 : 5), a)
                const [x2, y2] = polar(cx, cy, r + (major ? 2 : 0), a)
                return (
                    <line key={v} x1={x1} y1={y1} x2={x2} y2={y2}
                        stroke={major ? '#2a4060' : '#152030'}
                        strokeWidth={major ? 1.5 : 0.8} />
                )
            })}

            {/* Labels */}
            {labels.map(v => {
                const [lx, ly] = polar(cx, cy, r - 20, ang(v))
                return (
                    <text key={v} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle"
                        fill="#2a4060" fontSize="7" fontFamily="'Times New Roman', Times, serif">{v}</text>
                )
            })}

            {/* Needle */}
            <line x1={cx} y1={cy} x2={nx.toFixed(1)} y2={ny.toFixed(1)}
                stroke={zc} strokeWidth="2.5" strokeLinecap="round" filter="url(#glow-g)"
                style={{ transition: 'all 0.3s ease-out' }} />

            {/* Pivot */}
            <circle cx={cx} cy={cy} r="7" fill={zc} filter="url(#glow-g)" style={{ transition: 'fill 0.3s' }} />
            <circle cx={cx} cy={cy} r="3" fill="#040810" />

            {/* Zone label */}
            <text x={cx} y={cy + 28} textAnchor="middle" fill={zc}
                fontSize="9" fontFamily="'Times New Roman', Times, serif"
                style={{ transition: 'fill 0.3s' }}>{zone}</text>
        </svg>
    )
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AegisGrid() {
    const [data, setData] = useState(null)
    const [freqHist, setFreqHist] = useState(Array(60).fill(50))
    const [rocofHist, setRocofHist] = useState(Array(60).fill(0))
    const [logEntries, setLogEntries] = useState([])
    const [isLive, setIsLive] = useState(false)
    const [finished, setFinished] = useState(false)
    const [clock, setClock] = useState('')
    const [actionCounts, setActionCounts] = useState({
        'Stable': 0,
        'Battery Injection': 0,
        'Battery Charging': 0,
        'Load Shedding': 0,
        'Emergency Load Shedding': 0,
    })
    const idRef = useRef(0)

    // NEW STATE
    const [cooldown, setCooldown] = useState(false)
    const [cooldownLeft, setCooldownLeft] = useState(0)
    const [systemPaused, setSystemPaused] = useState(false)
    const [instabilityStreak, setInstabilityStreak] = useState(0)
    const [resuming, setResuming] = useState(false)

    // ── Style injection ─────────────────────────────────────────────────────────
    useEffect(() => {
        const s = document.createElement('style')
        s.textContent = `
      /* 'Times New Roman' is a system serif font — no import needed */
      *, *::before, *::after { box-sizing:border-box; margin:0; padding:0; }
      body { overflow:hidden; background:#040810; }
      body::before {
        content:''; position:fixed; inset:0; pointer-events:none; z-index:9999;
        background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,.07) 2px,rgba(0,0,0,.07) 4px);
      }
      @keyframes pulse  { 0%,100%{opacity:.3} 50%{opacity:1} }
      @keyframes blink  { 0%,100%{opacity:1}  50%{opacity:.15} }
      @keyframes scanH  { 0%,100%{opacity:.2} 50%{opacity:.9} }
      @keyframes fadeIn { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:translateY(0)} }
      .pulse-dot  { animation:pulse 2s ease-in-out infinite; }
      .crit-blink { animation:blink 1s ease-in-out infinite; }
      .log-entry  { animation:fadeIn .25s ease; }
      .scan-line::after {
        content:''; position:absolute; bottom:0; left:0; right:0; height:1px;
        background:linear-gradient(90deg,transparent,#00aaff,transparent);
        animation:scanH 4s linear infinite;
      }
      ::-webkit-scrollbar       { width:2px; }
      ::-webkit-scrollbar-thumb { background:#1a3060; }
    `
        document.head.appendChild(s)
        return () => document.head.removeChild(s)
    }, [])

    // ── Fetch logic ─────────────────────────────────────────────────────────────
    async function fetchNext() {
        try {
            const res = await fetch('http://localhost:8000/next', {
                signal: AbortSignal.timeout(1500)
            })
            if (!res.ok) throw new Error('HTTP ' + res.status)
            const json = await res.json()

            if (json.message === 'Simulation Finished') {
                setFinished(true)
                setIsLive(false)
                return null
            }

            setIsLive(true)
            setFinished(false)
            return json  // {frequency, rocof, battery_soc, action, load_status}

        } catch (e) {
            setIsLive(false)
            return null
        }
    }

    // ── Polling ─────────────────────────────────────────────────────────────────
    useEffect(() => {
        const tick = async () => {
            if (finished) return
            const d = await fetchNext()
            if (!d) return

            setData(d)
            setFreqHist(h => [...h.slice(1), d.frequency])
            setRocofHist(h => [...h.slice(1), d.rocof])
            setActionCounts(prev => ({ ...prev, [d.action]: (prev[d.action] ?? 0) + 1 }))

            // READ NEW FIELDS FROM API
            setCooldown(d.cooldown_active ?? false)
            setCooldownLeft(d.cooldown_remaining ?? 0)
            setSystemPaused(d.system_paused ?? false)
            setInstabilityStreak(d.instability_streak ?? 0)

            if (d.cooldown_log) {
                setLogEntries(prev => [{
                    id: idRef.current++,
                    ts: new Date().toLocaleTimeString('en-US', { hour12: false }),
                    msg: d.cooldown_log + ' — ' + (d.cooldown_remaining ?? 0) + 's remaining',
                    type: 'warning'
                }, ...prev].slice(0, 80))
            }

            if (d.burst_log) {
                setLogEntries(prev => [{
                    id: idRef.current++,
                    ts: new Date().toLocaleTimeString('en-US', { hour12: false }),
                    msg: d.burst_log,
                    type: 'critical'
                }, ...prev].slice(0, 80))
            }

            setLogEntries(prev => [{
                id: idRef.current++,
                ts: new Date().toLocaleTimeString('en-US', { hour12: false }),
                msg: `f=${d.frequency.toFixed(3)}Hz | R=${d.rocof.toFixed(4)} | Bat=${d.battery_soc}% | ${d.action}`,
                type: getZone(d.action).toLowerCase()
            }, ...prev].slice(0, 80))
        }

        tick()
        const poll = setInterval(tick, 333) // Increased polling to 3x per second
        const clk = setInterval(() =>
            setClock(new Date().toLocaleTimeString('en-US', { hour12: false })), 1000)
        return () => { clearInterval(poll); clearInterval(clk) }
    }, [finished])

    // ADMIN RESUME FUNCTION
    const handleAdminResume = async () => {
        setResuming(true)
        try {
            await fetch('http://localhost:8000/admin/resume', { method: 'POST' })
            setSystemPaused(false)
            setInstabilityStreak(0)
            setLogEntries(prev => [{
                id: idRef.current++,
                ts: new Date().toLocaleTimeString('en-US', { hour12: false }),
                msg: 'Admin resumed system — Crisis lock cleared',
                type: 'safe'
            }, ...prev].slice(0, 80))
        } catch (e) {
            // silent fail
        }
        setResuming(false)
    }

    const handleFullReset = async () => {
        try {
            await fetch('http://localhost:8000/admin/reset', { method: 'POST' })
            window.location.reload()
        } catch (e) {
            window.location.reload()
        }
    }

    // ── Derived values ──────────────────────────────────────────────────────────
    const action = data?.action ?? 'Stable'
    const load_status = data?.load_status ?? 'Normal'
    const frequency = data?.frequency ?? 50
    const rocof = data?.rocof ?? 0
    const battery_soc = data?.battery_soc ?? 100

    const zone = getZone(action)
    const zc = zColor(action)
    const rc = rColor(rocof)
    const bc = batColor(battery_soc)

    const freqChartData = freqHist.map((v, i) => ({ i, value: v }))
    const rocofChartData = rocofHist.map((v, i) => ({ i, value: v }))

    // ── Action cards config ─────────────────────────────────────────────────────
    const actionCards = [
        { key: 'Stable', label: 'STABLE', color: '#00ff88' },
        { key: 'Battery Injection', label: 'BATTERY INJ.', color: '#ffaa00' },
        { key: 'Battery Charging', label: 'BATTERY CHARGE', color: '#00aaff' },
        { key: 'Load Shedding', label: 'LOAD SHED', color: '#ff2244' },
        { key: 'Emergency Load Shedding', label: 'EMERGENCY SHED', color: '#ff2244' },
    ]

    return (
        <div style={{
            position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column',
            background: '#040810', fontFamily: "'Times New Roman', Times, serif", color: '#8ab4d4',
        }}>

            {/* ── CRISIS BURST OVERLAY ── */}
            {systemPaused && (
                <div style={{
                    position: 'fixed', inset: 0, background: 'rgba(0,0,0,.92)',
                    zIndex: 10001, display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center', gap: 24
                }}>
                    <div className="crit-blink" style={{ fontSize: 64, color: '#ff2244' }}>⚠</div>
                    <div style={{ fontFamily: 'Orbitron, sans-serif', fontSize: 36, fontWeight: 900, color: '#ff2244', letterSpacing: 6 }}>CRISIS BURST DETECTED</div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: 13, color: '#ff6666', letterSpacing: 3 }}>5 INSTABILITY EVENTS IN 10 SECONDS</div>
                        <div style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: 11, color: '#2a4060', letterSpacing: 2 }}>CASCADING FAILURE OR CYBER ATTACK SUSPECTED</div>
                    </div>
                    <div style={{ border: '1px solid #ff224444', padding: '8px 20px', borderRadius: 2 }}>
                        <div style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: 10, color: '#ff2244' }}>INSTABILITY STREAK: {instabilityStreak} EVENTS</div>
                    </div>
                    <div style={{ width: 200, height: 1, background: '#1a3060', margin: 'auto' }} />
                    <button
                        onClick={handleAdminResume}
                        disabled={resuming}
                        style={{
                            fontFamily: 'Orbitron, sans-serif', fontSize: 13, border: '2px solid #ff2244', color: '#ff2244',
                            background: 'transparent', padding: '12px 32px', borderRadius: 2,
                            cursor: 'pointer', letterSpacing: 4, marginTop: 8,
                            opacity: resuming ? 0.5 : 1
                        }}
                        onMouseEnter={e => !resuming && (e.target.style.background = '#ff224422')}
                        onMouseLeave={e => !resuming && (e.target.style.background = 'transparent')}
                    >
                        {resuming ? "RESUMING..." : "⬛ ADMIN RESUME"}
                    </button>
                    <div style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: 9, color: '#2a4060', letterSpacing: 1, textAlign: 'center' }}>
                        Manual intervention required. All control actions blocked.
                    </div>
                </div>
            )}

            {/* ── Simulation Finished Banner ─────────────────────────────────────── */}
            {finished && (
                <div style={{
                    position: 'fixed', inset: 0, background: 'rgba(0,0,0,.85)',
                    zIndex: 10000, display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center', gap: 20,
                }}>
                    <div style={{
                        fontFamily: "'Times New Roman', Times, serif", fontSize: 36, color: '#00aaff',
                        letterSpacing: 6, textShadow: '0 0 30px #00aaff88',
                    }}>■ SIMULATION COMPLETE</div>
                    <div style={{
                        fontFamily: "'Times New Roman', Times, serif", fontSize: 13,
                        color: '#2a4060', letterSpacing: 2,
                    }}>All CSV rows processed. Grid controller session ended.</div>
                    <button
                        onClick={handleFullReset}
                        style={{
                            fontFamily: "'Times New Roman', Times, serif", fontSize: 11,
                            border: '1px solid #00aaff', color: '#00aaff',
                            padding: '8px 24px', background: 'transparent', cursor: 'pointer',
                            letterSpacing: 3, marginTop: 10,
                        }}
                        onMouseEnter={e => e.target.style.background = '#00aaff22'}
                        onMouseLeave={e => e.target.style.background = 'transparent'}
                    >RESTART</button>
                </div>
            )}

            {/* ── HEADER ─────────────────────────────────────────────────────────── */}
            <div className="scan-line" style={{
                flexShrink: 0, height: 52, display: 'flex', alignItems: 'center',
                padding: '0 20px', gap: 24, position: 'relative',
                background: 'linear-gradient(90deg,#040810,#060f20,#040810)',
                borderBottom: '1px solid #1a3060',
            }}>
                {/* Logo */}
                <div>
                    <div style={{
                        fontFamily: "'Times New Roman', Times, serif", fontSize: 18, fontWeight: 900,
                        letterSpacing: 6, lineHeight: 1.1,
                    }}>
                        <span style={{ color: '#00aaff', textShadow: '0 0 20px #00aaff88' }}>AEGIS </span>
                        <span style={{ color: '#00ff88', textShadow: '0 0 20px #00ff8888' }}>GRID</span>
                    </div>
                    <div style={{
                        fontFamily: "'Times New Roman', Times, serif", fontSize: 9,
                        color: '#2a4060', letterSpacing: 3, marginTop: 2,
                    }}>REAL-TIME STABILITY CONTROLLER</div>
                </div>

                {/* Zone badge */}
                <div
                    className={zone === 'CRITICAL' ? 'crit-blink' : ''}
                    style={{
                        fontFamily: "'Times New Roman', Times, serif", fontSize: 11, fontWeight: 700,
                        letterSpacing: 3, padding: '4px 16px',
                        border: `1px solid ${cooldown && zone === 'SAFE' ? '#ffaa00' : zc}`,
                        color: cooldown && zone === 'SAFE' ? '#ffaa00' : zc,
                        boxShadow: `0 0 16px ${zc}44`,
                        transition: 'all .4s',
                    }}>── {cooldown && zone === 'SAFE' ? 'COOLDOWN' : zone} ──</div>

                {/* Right cluster */}
                <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 20 }}>
                    {/* Connection badge */}
                    <div style={{
                        fontFamily: "'Times New Roman', Times, serif", fontSize: 10,
                        padding: '3px 10px', letterSpacing: 2,
                        border: `1px solid ${finished ? '#2a4060' : isLive ? '#00ff88' : '#ffaa00'}`,
                        color: finished ? '#2a4060' : isLive ? '#00ff88' : '#ffaa00',
                        background: finished ? 'transparent' : isLive ? '#00ff8811' : '#ffaa0011',
                        boxShadow: isLive ? '0 0 12px #00ff8844' : 'none',
                    }}>
                        {finished ? '◉ FINISHED' : isLive ? '◉ LIVE' : '◉ OFFLINE'}
                    </div>
                    {/* Clock */}
                    <div style={{
                        fontFamily: "'Times New Roman', Times, serif", fontSize: 12, color: '#00aaff',
                    }}>{clock}</div>
                </div>
            </div>

            {/* ── MAIN GRID ──────────────────────────────────────────────────────── */}
            <div style={{
                flex: 1, display: 'grid',
                gridTemplateColumns: '260px 1fr 260px',
                gridTemplateRows: '1fr 180px',
                gap: 1, background: '#0f2040', overflow: 'hidden',
            }}>

                {/* ── PANEL 1: Frequency Monitor ──────────────────────────────────── */}
                <div style={{ background: '#070d1a', display: 'flex', flexDirection: 'column', gridRow: '1/2' }}>
                    <PanelHeader dotColor="#00aaff">FREQUENCY MONITOR</PanelHeader>

                    {/* Gauge */}
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 10 }}>
                        <FrequencyGauge freq={frequency} action={action} />
                    </div>

                    {/* Readout */}
                    <div style={{ textAlign: 'center', padding: '10px 14px 14px', borderTop: '1px solid #0f2040' }}>
                        <div style={{
                            fontFamily: "'Times New Roman', Times, serif", fontSize: 36, fontWeight: 900, lineHeight: 1,
                            color: zc, textShadow: `0 0 20px ${zc}88`, transition: 'color .3s',
                        }}>{(data?.frequency ?? 50).toFixed(3)}</div>
                        <div style={{
                            fontFamily: "'Times New Roman', Times, serif", fontSize: 10,
                            color: '#2a4060', letterSpacing: 3, marginTop: 4,
                        }}>HERTZ</div>

                        <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 12 }}>
                            {/* RoCoF */}
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 9, color: '#2a4060', letterSpacing: 1 }}>RoCoF</div>
                                <div style={{
                                    fontFamily: "'Times New Roman', Times, serif", fontSize: 16, fontWeight: 700,
                                    color: rc, marginTop: 2,
                                }}>{(rocof >= 0 ? '+' : '') + (data?.rocof ?? 0).toFixed(4)}</div>
                            </div>
                            {/* Battery */}
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 9, color: '#2a4060', letterSpacing: 1 }}>BATTERY</div>
                                <div style={{
                                    fontFamily: "'Times New Roman', Times, serif", fontSize: 16, fontWeight: 700,
                                    color: bc, marginTop: 2,
                                }}>{(data?.battery_soc ?? 100)}%</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── PANEL 2: Charts ────────────────────────────────────────────── */}
                <div style={{ background: '#070d1a', display: 'flex', flexDirection: 'column', gridRow: '1/2', overflow: 'hidden' }}>

                    {/* Frequency Chart */}
                    <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                        <PanelHeader dotColor="#00aaff">FREQUENCY TREND — LAST 60s</PanelHeader>
                        <div style={{ flex: 1, padding: '4px 8px', minHeight: 0 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={freqChartData} margin={{ top: 4, right: 4, left: 0, bottom: 4 }}>
                                    <CartesianGrid stroke="#0f2040" strokeWidth={0.5} vertical={false} />
                                    <XAxis dataKey="i" hide />
                                    <YAxis domain={[49, 51]} width={48}
                                        tick={{ fill: '#2a4060', fontSize: 8, fontFamily: "'Times New Roman', Times, serif" }}
                                        tickLine={false} axisLine={false}
                                        tickFormatter={v => v.toFixed(1) + ' Hz'} />
                                    <Line type="monotone" dataKey="value"
                                        stroke={zc} strokeWidth={2} dot={false} isAnimationActive={false} />
                                    <ReferenceLine y={49.8} stroke="#00ff8844" strokeDasharray="4 4" />
                                    <ReferenceLine y={50.2} stroke="#00ff8844" strokeDasharray="4 4" />
                                    <ReferenceLine y={49.5} stroke="#ff224444" strokeDasharray="3 3" />
                                    <ReferenceLine y={50.5} stroke="#ff224444" strokeDasharray="3 3" />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div style={{ height: 1, background: '#0f2040', flexShrink: 0 }} />

                    {/* RoCoF Chart */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                        <PanelHeader dotColor="#ffaa00">
                            RoCoF
                            <span style={{
                                fontFamily: "'Times New Roman', Times, serif", fontSize: 13, fontWeight: 700,
                                color: rc, marginLeft: 'auto',
                            }}>
                                {(rocof >= 0 ? '+' : '') + (data?.rocof ?? 0).toFixed(4)} Hz/s
                            </span>
                        </PanelHeader>
                        <div style={{ flex: 1, padding: '4px 8px', minHeight: 0 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={rocofChartData} margin={{ top: 4, right: 4, left: 0, bottom: 4 }}>
                                    <CartesianGrid stroke="#0f2040" strokeWidth={0.5} vertical={false} />
                                    <XAxis dataKey="i" hide />
                                    <YAxis domain={[-1, 1]} width={36}
                                        tick={{ fill: '#2a4060', fontSize: 8, fontFamily: 'Georgia,serif' }}
                                        tickLine={false} axisLine={false} />
                                    <Area type="monotone" dataKey="value"
                                        stroke={rc} fill={rc} fillOpacity={0.08}
                                        strokeWidth={2} dot={false} isAnimationActive={false} />
                                    <ReferenceLine y={0} stroke="#1a3060" />
                                    <ReferenceLine y={0.5} stroke="#ff224455" strokeDasharray="3 3" />
                                    <ReferenceLine y={-0.5} stroke="#ff224455" strokeDasharray="3 3" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* ── PANEL 3: Battery + Action ───────────────────────────────────── */}
                <div style={{ background: '#070d1a', display: 'flex', flexDirection: 'column', gridRow: '1/2' }}>

                    {/* Battery */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', opacity: cooldown ? 0.5 : 1, outline: cooldown ? '1px solid #ffaa0066' : 'none' }}>
                        <PanelHeader dotColor="#00ff88">ESS BATTERY STATUS</PanelHeader>
                        <div style={{
                            flex: 1, display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'center', gap: 12, padding: 10,
                        }}>
                            {/* Battery visual */}
                            <div style={{ position: 'relative' }}>
                                {/* Cap */}
                                <div style={{
                                    width: 24, height: 6, background: '#2a4060',
                                    borderRadius: '2px 2px 0 0',
                                    position: 'absolute', top: -8, left: '50%', transform: 'translateX(-50%)',
                                }} />
                                {/* Body */}
                                <div style={{
                                    width: 80, height: 130, border: '2px solid #2a4060',
                                    borderRadius: 4, overflow: 'hidden', position: 'relative',
                                }}>
                                    {/* Fill */}
                                    <div style={{
                                        position: 'absolute', bottom: 0, left: 0, right: 0,
                                        height: (data?.battery_soc ?? 100) + '%',
                                        transition: 'height .8s ease, background .5s',
                                        background: `linear-gradient(0deg, ${bc}, ${bc}44)`,
                                    }} />
                                    {/* Pct overlay */}
                                    <div style={{
                                        position: 'absolute', inset: 0,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontFamily: "'Times New Roman', Times, serif", fontSize: 18, fontWeight: 900,
                                        color: '#fff', textShadow: '0 0 10px #000',
                                    }}>{(data?.battery_soc ?? 100)}%</div>
                                </div>
                            </div>

                            {/* Action label */}
                            <div style={{
                                fontFamily: "'Times New Roman', Times, serif", fontSize: 11,
                                color: cooldown ? '#ffaa00' : zc, textAlign: 'center', letterSpacing: 2, marginTop: 4,
                                textShadow: `0 0 10px ${zc}88`,
                            }}>{cooldown ? "DISPATCH LOCKED" : (data?.action ?? 'Stable')}</div>
                        </div>
                    </div>

                    <div style={{ height: 1, background: '#0f2040', flexShrink: 0 }} />

                    {/* System Status */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <PanelHeader dotColor="#00aaff">SYSTEM STATUS</PanelHeader>
                        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>

                            {/* Load Status */}
                            <div>
                                <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 9, color: '#2a4060', letterSpacing: 1 }}>LOAD STATUS</div>
                                <div style={{
                                    fontFamily: "'Times New Roman', Times, serif", fontSize: 13, marginTop: 4,
                                    color: load_status === 'Industrial Shed' ? '#ff2244' : '#00ff88',
                                    background: load_status === 'Industrial Shed' ? '#ff224411' : '#00ff8811',
                                    padding: '4px 8px', borderRadius: 2, display: 'inline-block',
                                }}>
                                    {load_status === 'Industrial Shed' ? '⚡ INDUSTRIAL SHED' : '✓ NORMAL'}
                                </div>
                            </div>

                            {/* Simulation status */}
                            <div>
                                <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 9, color: '#2a4060', letterSpacing: 1 }}>SIMULATION</div>
                                <div style={{
                                    fontFamily: "'Times New Roman', Times, serif", fontSize: 11, marginTop: 4,
                                    color: finished ? '#2a4060' : isLive ? '#00ff88' : '#ffaa00',
                                }}>
                                    {finished ? '■ FINISHED' : isLive ? '● STREAMING' : '○ CONNECTING...'}
                                </div>
                            </div>

                            {/* RoCoF status */}
                            <div>
                                <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 9, color: '#2a4060', letterSpacing: 1 }}>RoCoF STATUS</div>
                                <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 11, marginTop: 4, color: rc }}>
                                    {Math.abs(rocof) > 0.5 ? '⚠ CRISIS' : Math.abs(rocof) > 0.3 ? '△ ELEVATED' : '✓ STABLE'}
                                </div>
                            </div>

                            {/* Control Cooldown */}
                            <div>
                                <div style={{ fontFamily: "Share Tech Mono, monospace", fontSize: 9, color: '#2a4060', letterSpacing: 1 }}>CONTROL COOLDOWN</div>
                                <div style={{
                                    padding: '4px 8px', borderRadius: 2, marginTop: 4,
                                    background: cooldown ? '#ffaa0011' : '#00ff8811',
                                    border: `1px solid ${cooldown ? '#ffaa00' : '#00ff88'}`,
                                    color: cooldown ? '#ffaa00' : '#00ff88',
                                    fontFamily: 'Orbitron, sans-serif', fontSize: 11, letterSpacing: 2
                                }}>
                                    {cooldown ? `⏳ BLOCKED — ${cooldownLeft}s` : "✓ READY"}
                                </div>
                            </div>

                            {/* Instability Streak */}
                            <div>
                                <div style={{ fontFamily: "Share Tech Mono, monospace", fontSize: 9, color: '#2a4060', letterSpacing: 1 }}>INSTABILITY STREAK</div>
                                <div className={instabilityStreak >= 5 ? 'crit-blink' : ''} style={{
                                    padding: '4px 8px', borderRadius: 2, marginTop: 4,
                                    color: instabilityStreak === 0 ? '#00ff88' : instabilityStreak < 3 ? '#ffaa00' : instabilityStreak < 5 ? '#ff6600' : '#ff2244',
                                    background: (instabilityStreak === 0 ? '#00ff88' : instabilityStreak < 3 ? '#ffaa00' : instabilityStreak < 5 ? '#ff6600' : '#ff2244') + '11',
                                    border: `1px solid ${instabilityStreak === 0 ? '#00ff88' : instabilityStreak < 3 ? '#ffaa00' : instabilityStreak < 5 ? '#ff6600' : '#ff2244'}`,
                                    fontFamily: 'Orbitron, sans-serif', fontSize: 11, letterSpacing: 2
                                }}>
                                    {instabilityStreak === 0 ? "✓ CLEAR" : instabilityStreak < 5 ? (instabilityStreak >= 3 ? "⚠ " : "△ ") + instabilityStreak + " / 5" : "🔴 LOCKED"}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── BOTTOM ROW ──────────────────────────────────────────────────── */}
                <div style={{
                    gridColumn: '1/4', gridRow: '2/3',
                    display: 'grid', gridTemplateColumns: '300px 1fr 280px', gap: 1,
                }}>

                    {/* ── LOAD SECTOR STATUS ── */}
                    <div style={{ background: '#070d1a', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        <PanelHeader dotColor="#ffaa00">LOAD SECTOR STATUS</PanelHeader>
                        <div style={{ flex: 1, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {[
                                {
                                    name: 'HOSPITAL',
                                    icon: '🏥',
                                    kw: 180,
                                    active: true,
                                    protected: true,
                                    priority: 'P1 — CRITICAL',
                                },
                                {
                                    name: 'INDUSTRIAL',
                                    icon: '🏭',
                                    kw: 580,
                                    active: action === 'Stable' || action === 'Battery Injection',
                                    protected: false,
                                    priority: 'P3 — FIRST SHED',
                                },
                                {
                                    name: 'RESIDENTIAL',
                                    icon: '🏘️',
                                    kw: 320,
                                    active: action !== 'Emergency Load Shedding',
                                    protected: false,
                                    priority: 'P2 — SECOND SHED',
                                },
                                {
                                    name: 'COMMERCIAL',
                                    icon: '🏢',
                                    kw: 275,
                                    active: action !== 'Emergency Load Shedding',
                                    protected: false,
                                    priority: 'P2 — SECOND SHED',
                                },
                            ].map(sector => {
                                const col = sector.protected
                                    ? '#00aaff'
                                    : sector.active ? '#00ff88' : '#ff2244'
                                const status = sector.protected
                                    ? '⚡ PROTECTED'
                                    : sector.active ? '✓ ACTIVE' : '✗ SHED'
                                return (
                                    <div key={sector.name} style={{
                                        border: `1px solid ${col}44`,
                                        borderLeft: `3px solid ${col}`,
                                        borderRadius: 2, padding: '6px 10px',
                                        background: sector.active ? `${col}09` : '#ff224408',
                                        display: 'flex', alignItems: 'center', gap: 10,
                                        transition: 'all .5s',
                                        boxShadow: !sector.active ? '0 0 10px #ff224422' : 'none',
                                    }}>
                                        {/* Status dot */}
                                        <div className={!sector.active ? 'crit-blink' : sector.protected ? 'pulse-dot' : ''}
                                            style={{
                                                width: 8, height: 8, borderRadius: '50%',
                                                background: col, boxShadow: `0 0 8px ${col}`,
                                                flexShrink: 0,
                                            }} />
                                        {/* Info */}
                                        <div style={{ flex: 1 }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 11, fontWeight: 700, color: col }}>
                                                    {sector.icon} {sector.name}
                                                </span>
                                                <span style={{
                                                    fontFamily: "'Times New Roman', Times, serif", fontSize: 9, fontWeight: 700,
                                                    color: col, letterSpacing: 1,
                                                }}>{status}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                                                <span style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 8, color: '#2a4060' }}>
                                                    {sector.priority}
                                                </span>
                                                <span style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 8, color: sector.active ? col : '#2a4060' }}>
                                                    {sector.active ? sector.kw + ' kW' : '0 kW'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Control Actions History */}
                    <div style={{ background: '#070d1a', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        <PanelHeader dotColor="#00aaff">CONTROL ACTIONS HISTORY</PanelHeader>
                        <div style={{
                            flex: 1, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
                            gap: 8, padding: '10px 14px', alignItems: 'start',
                        }}>
                            {actionCards.map(({ key, label, color }) => {
                                const isCurrentAction = action === key
                                const isCritCard = key === 'Emergency Load Shedding' && isCurrentAction
                                return (
                                    <div
                                        key={key}
                                        className={isCritCard ? 'crit-blink' : ''}
                                        style={{
                                            border: `1px solid ${isCurrentAction ? color : color + '44'}`,
                                            borderRadius: 2, padding: 10,
                                            display: 'flex', flexDirection: 'column', gap: 6,
                                            background: isCurrentAction ? `${color}11` : 'transparent',
                                            boxShadow: isCurrentAction ? `0 0 16px ${color}44` : 'none',
                                            transition: 'all .4s',
                                            position: 'relative'
                                        }}>
                                        {cooldown && key !== 'Stable' && (
                                            <div style={{
                                                position: 'absolute', inset: 0, background: 'rgba(4,8,16,.6)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                zIndex: 10
                                            }}>
                                                <span style={{ fontFamily: 'Share Tech Mono, monospace', fontSize: 8, color: '#ffaa00', letterSpacing: 2 }}>LOCKED</span>
                                            </div>
                                        )}
                                        <div style={{
                                            fontFamily: "'Times New Roman', Times, serif", fontSize: 9, fontWeight: 700,
                                            letterSpacing: 2, color: isCurrentAction ? color : color + '88',
                                        }}>{label}</div>
                                        <div style={{
                                            fontFamily: "'Times New Roman', Times, serif", fontSize: 22, fontWeight: 700,
                                            color: isCurrentAction ? color : color + '88',
                                            textShadow: isCurrentAction ? `0 0 12px ${color}66` : 'none',
                                        }}>{actionCounts[key] ?? 0}</div>
                                        <div style={{
                                            fontFamily: "'Times New Roman', Times, serif", fontSize: 8, color: '#2a4060',
                                        }}>EVENTS</div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Audit Log */}
                    <div style={{ background: '#070d1a', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        <PanelHeader dotColor="#ff2244">AUDIT LOG</PanelHeader>
                        <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
                            {logEntries.map(entry => (
                                <div key={entry.id} className="log-entry" style={{
                                    padding: '5px 14px', borderBottom: '1px solid #07090f',
                                    display: 'grid', gridTemplateColumns: '60px 1fr',
                                    gap: 6, fontSize: 9, fontFamily: "'Times New Roman', Times, serif",
                                }}>
                                    <span style={{ color: '#2a4060' }}>{entry.ts}</span>
                                    <span style={{
                                        color: entry.type === 'critical' ? '#ff2244'
                                            : entry.type === 'warning' ? '#ffaa00'
                                                : entry.type === 'safe' ? '#00ff88'
                                                    : '#00aaff',
                                        lineHeight: 1.4,
                                    }}>{entry.msg}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    )
}
