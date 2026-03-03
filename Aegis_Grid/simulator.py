# simulator.py

import pandas as pd

class DataSimulator:
    def __init__(self, path):
        self.data = pd.read_csv(path)
        self.index = 1

    def get_next(self):
        if self.index >= len(self.data):
            self.index = 1 # Loop back to start

        current = self.data.iloc[self.index]["Frequency"]
        previous = self.data.iloc[self.index - 1]["Frequency"]

        self.index += 1

        return current, previous
"""import pandas as pd

class DataSimulator:
    def __init__(self, path):
        self.data = pd.read_csv(path)
        self.index = 0

    def get_next(self):
        if self.index >= len(self.data):
            return None
        row = self.data.iloc[self.index]
        self.index += 1
        return row.to_dict()"""