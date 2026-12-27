df = pd.read_json("movies.json").groupby("Major Genre")["Worldwide Gross"].sum().nlargest(10).reset_index()
chart = alt.Chart(df).mark_bar().encode(x="Worldwide Gross", y=alt.Y("Major Genre").sort("-x"))
