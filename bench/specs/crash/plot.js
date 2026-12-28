const a = new Date("2008-09-01"), b = new Date("2009-03-31")
const chart = Plot.plot({title: "The 2008 crash hit all five", color: {legend: true}, marks: [
  Plot.rectX([0], {x1: a, x2: b, fillOpacity: .2}),
  Plot.lineY(csv("stocks.csv").map(d => ({...d, date: new Date(d.date)})), {x: "date", y: "price", stroke: "symbol"}),
  Plot.text(["The crash"], {x: a, frameAnchor: "top-left"})]})
