const chart = Plot.rectY(json("penguins.json"), Plot.binX({y: "count"}, {x: "Body Mass (g)", fx: "Species"})).plot()
