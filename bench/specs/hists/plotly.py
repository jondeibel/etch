chart = px.histogram(pd.read_json("penguins.json"), x="Body Mass (g)", facet_col="Species")
