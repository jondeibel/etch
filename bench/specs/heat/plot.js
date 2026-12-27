const data = csv("seattle-weather.csv"), at = {x: d => d.date.getUTCMonth() + 1, y: d => d.date.getUTCFullYear()}
const chart = Plot.plot({y: {tickFormat: "d"}, marks: [Plot.cell(data, Plot.group({fill: "mean"}, {...at, fill: "temp_max"})), Plot.text(data, Plot.group({text: d => (d.reduce((a, b) => a + b) / d.length).toFixed(1)}, {...at, text: "temp_max"}))]})
