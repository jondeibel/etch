chart = ggplot(pd.read_json("penguins.json"), aes("Body Mass (g)")) + geom_histogram() + facet_wrap("Species")
