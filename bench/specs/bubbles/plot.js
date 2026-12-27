const data = json("gapminder.json").filter(d => d.year === 2005), at = {x: "fertility", y: "life_expect"}
const chart = Plot.plot({color: {type: "categorical", legend: true}, r: {range: [0, 30]}, marks: [Plot.dot(data, {...at, r: "pop", fill: "cluster"}), Plot.text(data, {...at, text: "country", dy: -10})]})
