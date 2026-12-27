base = alt.Chart(pd.read_json("gapminder.json").query("year == 2005")).encode(x="fertility", y=alt.Y("life_expect").scale(zero=False))
chart = base.mark_circle().encode(size="pop", color="cluster:N") + base.mark_text(dy=-10).encode(text="country")
