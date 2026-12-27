chart = ggplot(pd.read_json("gapminder.json").query("year == 2005"), aes("fertility", "life_expect")) + geom_point(aes(size="pop", color="factor(cluster)")) + geom_text(aes(label="country"))
