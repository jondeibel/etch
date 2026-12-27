df = pd.read_json("movies.json").groupby("Major Genre")["Worldwide Gross"].sum().nlargest(10).reset_index()
sns.barplot(df, x="Worldwide Gross", y="Major Genre")
