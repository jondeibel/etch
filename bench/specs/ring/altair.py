df = pd.read_csv("seattle-weather.csv", parse_dates=["date"]).query("date.dt.year == 2015")
df["a"] = df.date.dt.dayofyear; df["b"] = df.a + 1
chart = alt.Chart(df, title="A year of Seattle weather").mark_arc().encode(alt.Theta("a:Q").scale(domain=[1, 366]), theta2="b", radius=alt.Radius("temp_min:Q").scale(domain=[-15, 40]), radius2="temp_max", color="temp_max:Q")
