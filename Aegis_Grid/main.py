from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from simulator import DataSimulator
from processor import calculate_rocof
from controller import control_logic
from state import GridState
import time as _time

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

simulator = DataSimulator("data/microgrid.csv")
grid = GridState()

# FEATURE 1 VARIABLES
_last_action_time = 0.0      # timestamp of last major action
_cooldown_active  = False    # whether cooldown is currently running
COOLDOWN_SECONDS  = 5.0      # cooldown window duration

# FEATURE 2 VARIABLES
_instability_timestamps = []   # list of timestamps of instability events
_system_paused          = False  # True = Crisis Burst Auto-Lock engaged
BURST_WINDOW_SECONDS    = 10.0   # window to detect burst
BURST_THRESHOLD         = 5      # number of events to trigger lock

def is_major_action(action: str) -> bool:
    return action in [
        "Battery Injection",
        "Load Shedding",
        "Emergency Load Shedding"
    ]

def is_unstable(action: str) -> bool:
    return action in [
        "Battery Injection",
        "Load Shedding",
        "Emergency Load Shedding"
    ]

@app.get("/")
def root():
    return {"message": "Aegis Grid Backend Running"}

@app.get("/next")
def next_step():
    global _last_action_time, _cooldown_active, _instability_timestamps, _system_paused

    data = simulator.get_next()
    if not data:
        return {"message": "Simulation Finished"}

    current, previous = data
    rocof = calculate_rocof(current, previous)
    freq, soc, action, load = control_logic(current, rocof, grid.battery_soc)

    # FEATURE 1: COOLDOWN LOGIC
    now = _time.time()
    time_since_last = now - _last_action_time
    _cooldown_active = time_since_last < COOLDOWN_SECONDS

    if _cooldown_active:
        action = "Stable"      # block corrective action
        load   = "Normal"      # block shedding
        cooldown_log = "Cooldown Active"
    else:
        cooldown_log = None

    if not _cooldown_active and is_major_action(action):
        _last_action_time = now

    if _cooldown_active:
        cooldown_remaining = round(COOLDOWN_SECONDS - time_since_last, 1)
    else:
        cooldown_remaining = 0.0

    # FEATURE 2: BURST DETECTION
    if _system_paused:
        action = "Stable"
        load   = "Normal"
        burst_log = "Crisis Burst Active — Awaiting Admin Resume"
    else:
        burst_log = None

    if not _system_paused and is_unstable(action):
        _instability_timestamps.append(now)

    _instability_timestamps = [
        t for t in _instability_timestamps
        if now - t <= BURST_WINDOW_SECONDS
    ]

    if len(_instability_timestamps) >= BURST_THRESHOLD:
        _system_paused = True
        burst_log = "Crisis Burst Detected — System Auto-Locked"

    # UPDATE STATE
    grid.frequency = freq
    grid.rocof = rocof
    grid.battery_soc = soc
    grid.action = action
    grid.load_status = load

    return {
        "frequency": grid.frequency,
        "rocof": grid.rocof,
        "battery_soc": grid.battery_soc,
        "action": grid.action,
        "load_status": grid.load_status,
        "cooldown_active":    _cooldown_active,
        "cooldown_remaining": cooldown_remaining,
        "cooldown_log":       cooldown_log,
        "system_paused":       _system_paused,
        "instability_streak":  len(_instability_timestamps),
        "burst_log":           burst_log
    }

@app.post("/admin/resume")
def admin_resume():
    global _system_paused, _instability_timestamps
    _system_paused = False
    _instability_timestamps = []
    return {"message": "System Resumed", "status": "ok"}

@app.post("/admin/reset")
def admin_reset():
    global _system_paused, _instability_timestamps, _last_action_time, _cooldown_active
    simulator.index = 1
    grid.battery_soc = 80
    _system_paused = False
    _instability_timestamps = []
    _last_action_time = 0.0
    _cooldown_active = False
    return {"message": "System Reset to Initial State", "status": "ok"}