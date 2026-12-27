const chart = Plot.lineY(csv("stocks.csv"), {x: d => new Date(d.date), y: "price", stroke: "symbol"}).plot({color: {legend: true}})
