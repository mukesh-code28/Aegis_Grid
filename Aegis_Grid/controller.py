# controller.py

SAFE_MIN = 49.8
CRISIS = 49.5
ROCOF_LIMIT = 0.5

def control_logic(freq, rocof, soc):

    action = "Stable"
    load_status = "Normal"

    if freq < SAFE_MIN or abs(rocof) > ROCOF_LIMIT:
        if soc > 20:
            action = "Battery Injection"
            soc -= 2
            freq += 0.2
        else:
            action = "Load Shedding"
            load_status = "Industrial Shed"
            freq += 0.3
    elif freq > 50.0:
        if soc < 100:
            action = "Battery Charging"
            soc += 1
            if soc > 100: soc = 100
            freq -= 0.1

    if freq < CRISIS:
        action = "Emergency Load Shedding"

    return freq, soc, action, load_status