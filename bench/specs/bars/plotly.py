df = pd.read_json("movies.json").groupby("Major Genre")["Worldwide Gross"].sum().nlargest(10)[::-1].reset_index()
chart = px.bar(df, x="Worldwide Gross", y="Major Genre")
