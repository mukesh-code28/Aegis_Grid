# AEGIS GRID — Predictive Stability Microgrid Controller

AEGIS GRID is a high-fidelity power system monitoring and control platform designed to address the **"Low Inertia"** problem in modern renewable-heavy microgrids. It utilizes **Rate of Change of Frequency (RoCoF)** as a primary control metric to predict and mitigate grid instability faster than traditional frequency-only relays.

---

## 🚀 Key Engineering Features

### 1. Real-Time RoCoF Analysis ($df/dt$)
Unlike standard controllers that wait for frequency to drop below a dangerous threshold, AEGIS calculates the **derivative of frequency** every 333ms. This allows the system to detect the *imbalance of power* (generation vs load) seconds before a blackout occurs.

### 2. Intelligent Tiered Response
The backend controller implements a multi-tier defense strategy:
*   **Safe Zone (49.8Hz - 50.2Hz):** Nominal operation.
*   **Corrective Charging (>50.0Hz):** Excess power is diverted to the ESS (Energy Storage System).
*   **Battery Injection (RoCoF > 0.3Hz/s):** Rapid battery discharge to stabilize frequency.
*   **Load Shedding (RoCoF > 0.5Hz/s):** Prioritized shedding of non-critical loads (Industrial -> Residential).

### 3. Grid Recovery Cooldown (New)
To prevent "Control Hunting" (where rapid toggling of battery/load causes further instability), the system enforces a **5-second recovery window** after any major corrective action. This ensures the grid settling time is respected before new actions are taken.

### 4. Crisis Burst Auto-Lock (Anti-Cyber Attack / Cascading Failure)
A unique safety feature that monitors the *streak* of instability. If **5 instability events** occur within **10 seconds**, the system assumes a cascading failure or external cyber interference and enters a **Hard Lock State**. Control is paused, and manual **Admin Resume** is required to restore automated operations.

---

## 🛠️ Technical Stack

*   **Frontend:** React 18, Vite, Recharts (Real-time telemetry), Custom SVG Gauges.
*   **Backend:** FastAPI (Python), Uvicorn.
*   **Control Theory:** Derivative-based stability control (RoCoF), Priority-queued Load Shedding.
*   **Aesthetics:** High-contrast SCADA design with **Times New Roman** typography for maximum readability in mission-critical environments.

---

## 📦 Installation & Setup

### 1. Backend Setup
```bash
cd Aegis_Grid
pip install fastapi uvicorn pandas
python -m uvicorn main:app --port 8001
```

### 2. Frontend Setup
```bash
npm install
npm run dev -- --port 5174
```

---

## 📊 Dashboard Overview

*   **Frequency Monitor:** Visualizes current HZ and deviation zones.
*   **Trend Analysis:** Dual-chart view showing Frequency drift vs RoCoF magnitude.
*   **Audit Log:** High-resolution telemetry log tracking `f`, `R`, and `SOC` per tick.
*   **Load Sector Status:** Shows real-time connectivity of critical (Hospital) vs non-critical (Commercial) assets.
*   **System Status:** Monitors Control Cooldown and Instability Streak counters.

---

## ⚖️ License
AEGIS GRID: Physics-Informed Control for the Next Generation Utility.
Designed for high-reliability ECE and Smart Grid applications.
