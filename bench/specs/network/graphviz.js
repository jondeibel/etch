const {nodes, links} = json("miserables.json")
const chart = `graph{layout=sfdp;overlap=prism;node[style=filled,colorscheme=set312];${nodes.map(n => `${n.index}[label="${n.name}",fillcolor=${n.group % 12 + 1}]`).join(";")};${links.map(l => `${l.source}--${l.target}`).join(";")}}`
