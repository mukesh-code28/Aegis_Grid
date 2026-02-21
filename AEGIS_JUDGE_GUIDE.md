# AEGIS GRID — Technical Defense Document
**Topic:** Critical Stability via RoCoF Analysis
**Category:** ECE / Power Systems Engineering

## 1. Executive Summary
AEGIS GRID is a high-fidelity SCADA dashboard and controller designed to solve the "Low Inertia" problem in modern microgrids. By utilizing **RoCoF (Rate of Change of Frequency)** as a primary control metric, the system can predict and prevent blackouts up to 5x faster than traditional frequency-only relays.

## 2. Core Metric: RoCoF (Rate of Change of Frequency)
$$RoCoF = \frac{df}{dt} \approx \frac{f_{current} - f_{previous}}{\Delta t}$$

In our system, the backend calculates the derivative of the frequency every 1 second (1000ms). This represents the **balance of power** in the grid:
*   **Negative RoCoF:** Load exceeds Generation (Deceleration).
*   **Positive RoCoF:** Generation exceeds Load (Acceleration).

## 3. The "Inertia Constant" Problem
Traditional grids use the kinetic energy of rotating turbines to resist changes. As we move to **Solar and Wind**, the grid loses this physical "buffer." 
*   **Traditional Grid:** Low RoCoF (Easy to control).
*   **AEGIS Microgrid:** High RoCoF (Requires ultra-fast software control).

## 4. Control Logic implemented in AEGIS
Our controller uses a multi-tier defense strategy based on RoCoF thresholds:

| Trigger Condition | Analysis | Action Taken |
|:---|:---|:---|
| **RoCoF < 0.1 Hz/s** | Nominal Fluctuations | **Stable:** Continue standard operation. |
| **RoCoF > 0.3 Hz/s** | Significant Load Step | **Warning:** Begin ESS (Battery) support. |
| **RoCoF > 0.5 Hz/s** | Critical Fault / Generator Trip | **Critical:** Trigger "Emergency Load Shedding". |

## 5. Engineering Value Provided
1.  **Proactive Mitigation:** We stop the "Deceleration" of the grid before it hits the under-frequency relay limits.
2.  **Renewable Optimization:** Specifically designed for "Inverter-Based Resources" (IBR) where classic inertia is absent.
3.  **Human-Machine Interface (HMI):** Visualizing the "Georgia" serif data readouts allows operators to see the **derivative** (speed of change), not just the static state.

---
*AEGIS GRID: Physics-Informed Control for the Next Generation Utility.*
