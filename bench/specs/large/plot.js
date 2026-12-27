const chart = Plot.lineY(csv("large.csv"), Plot.binX({y: "mean"}, {x: "date", y: "temp", stroke: "city", interval: "month"})).plot({color: {legend: true}})
