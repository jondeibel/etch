sns.displot(pd.read_json("penguins.json"), x="Body Mass (g)", col="Species")
