df = pd.read_json("gapminder.json").query("year == 2005")
ax = sns.scatterplot(df, x="fertility", y="life_expect", size="pop", hue="cluster", palette="deep", sizes=(20, 1000))
for r in df.itertuples(): ax.text(r.fertility, r.life_expect, r.country)
