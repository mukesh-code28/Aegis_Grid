# AEGIS GRID — Real-Time Power Grid Stability Controller (v2.8)

AEGIS GRID is a high-fidelity ECE (Electronics and Communication Engineering) dashboard designed to simulate and monitor a resilient power grid. It provides real-time analysis of frequency stability, voltage monitoring, and automated load control to prevent systemic grid collapse.

## � Project Overview

The system acts as a **Supervisory Control and Data Acquisition (SCADA)** interface for a balanced power network. It monitors three primary stability vectors:
1.  **Frequency Synchronization (Hz)**: Ensuring the grid operates at exactly 50 Hz.
2.  **Voltage Stability (p.u.)**: Tracking voltage drops and surges in Per-Unit values.
3.  **Active Power Flow**: Visualizing the transfer of energy from renewable sources and ESS to hierarchical loads.

---

## 🛠️ Core Implementation Features

### 1. Digital Twin Simulation Engine
The dashboard is powered by a **5-Phase Mock Telemetry Engine** that implements discrete-time physics simulation:
*   **Stability Drifts**: Simulates the rotating inertia of the grid losing or gaining synchronization.
*   **Glitch Filtering**: Implements a software-based filter that differentiates between sensor noise (spikes) and actual grid crisis.
*   **Fault Injection**: Can simulate "Grid Stress" by dropping base frequency and voltage to test protective relay logic.

### 2. ECE Engineering Instruments
*   **Per-Unit (p.u.) Voltage Monitor**: Displays voltage relative to fixed nomimal values ($V_{actual} / V_{base}$), a standard in ECE power systems.
*   **Frequency Gauge**: A custom SVG instrument that visualizes the "Zone of Operation" (Safe, Warning, Critical).
*   **RoCoF (Rate of Change of Frequency)**: Monitors the acceleration of frequency drops ($df/dt$), critical for fast-acting protection.

### 3. Smart Grid Control Logic
*   **ESS Battery Dispatch**: Automatically kicks in when $f < 49.8Hz$ to provide frequency support until stability is regained.
*   **Hierarchical Load Shedding**: Implements a priority-based logic:
    *   **Tier 1 (Hospital)**: Protected; never shed automatically.
    *   **Tier 4 (Residential)**: Shed first during frequency instability.
*   **Live Power Flow Topology**: An SVG-based "Single Line Diagram" that shows energy paths from Solar, Wind, and Batteries into the Load Bus Bar.

### 4. Aesthetics & Design
*   **Midnight Tech Theme**: A premium deep-slate palette optimized for 24/7 control room work.
*   **Georgia Typography**: Provides a professional, "Engineering Report" feel that is distinct from generic web apps.
*   **Micro-Animations**: Real-time pulsing of power lines and scan-lines to indicate live system state.

---

## 🎮 How to use the Controller

1.  **Monitor**: Watch the **Frequency Gauge** and **Voltage Monitor**. Green is nominal ($50Hz$ and $1.0 p.u.$).
2.  **Analyze**: Use the **Topology Map** to see which sources are providing power. Solar typically fluctuates more than Wind.
3.  **Stress Test**: Hover over the **"STRESS GRID"** button. This simulates a major plant tripping. You will see frequency drop and the Audit Log will record "Under-voltage alarms."
4.  **Manual Override**: Click the **"SHED LOAD"** button on individual sector cards to manually disconnect a neighborhood or transit system to save the grid.
5.  **Audit**: Check the **Audit Log** (Bottom Right) to see the history of system-driven actions (e.g., Battery Dispatch).

---

## 🏗️ Technical Stack

*   **Frontend**: React 18, Vite.
*   **Analytics**: Recharts (Customized for ECE data visualization).
*   **Vector Graphics**: High-performance SVG with dynamic attribute binding for real-time flow.
*   **Styles**: Pure CSS-in-JS + Global CSS Injection (Zero external CSS dependency).

## 🔌 Backend Integration (FastAPI)

The frontend is now configured to connect to a Python/FastAPI backend.

### 1. Requirements
Ensure you have the following installed:
- `pip install fastapi uvicorn pandas`

### 2. Implementation Note
The frontend polls `http://localhost:8000/api/telemetry` every second. Your FastAPI endpoint should return a JSON object matching this structure:
```json
{
  "corrected_frequency_hz": 50.012,
  "voltage_pu": 0.998,
  "zone": "SAFE",
  "solar_kw": 450,
  "wind_kw": 320,
  "battery_soc_pct": 82,
  "battery_dispatch_kw": 0,
  "sectors": { ... },
  "actions": []
}
```

### 3. Critical: Enable CORS
Since the React app (port 5173) and FastAPI (port 8000) run on different ports, you **must** enable CORS in your `main.py`:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Or ["http://localhost:5173"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---
*Developed for ECE/EE stability analysis. Connection to Python backend is active.*
