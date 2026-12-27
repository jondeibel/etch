df = pd.read_json("gapminder.json").query("year == 2005").astype({"cluster": str})
chart = px.scatter(df, x="fertility", y="life_expect", size="pop", color="cluster", text="country")
