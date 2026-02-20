from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from simulator import DataSimulator
from processor import calculate_rocof
from controller import control_logic
from state import GridState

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

@app.get("/")
def root():
    return {"message": "Aegis Grid Backend Running"}

@app.get("/next")
def next_step():

    data = simulator.get_next()

    if not data:
        return {"message": "Simulation Finished"}

    current, previous = data

    rocof = calculate_rocof(current, previous)

    freq, soc, action, load = control_logic(current, rocof, grid.battery_soc)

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
        "load_status": grid.load_status
    }