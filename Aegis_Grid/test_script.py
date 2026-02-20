"""from simulator import DataSimulator

sim = DataSimulator("data/microgrid.csv")

for i in range(5):
    data = sim.get_next()
    print("Reading:", data)
from simulator import DataSimulator

sim = DataSimulator("data/microgrid.csv")

while True:
    data = sim.get_next()
    if data is None:
        break

    if data["voltage"] < 220:
        print("⚠ Low Voltage Detected:", data)
    else:
        print("Normal:", data)"""