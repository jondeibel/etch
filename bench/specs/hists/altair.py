chart = alt.Chart(pd.read_json("penguins.json")).mark_bar().encode(x=alt.X("Body Mass (g)").bin(), y="count()", column="Species")
