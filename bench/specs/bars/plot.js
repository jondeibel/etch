const data = json("movies.json").filter(d => d["Major Genre"])
const chart = Plot.plot({marginLeft: 110, marks: [Plot.barX(data, Plot.groupY({x: "sum"}, {x: "Worldwide Gross", y: "Major Genre", sort: {y: "-x", limit: 10}}))]})
