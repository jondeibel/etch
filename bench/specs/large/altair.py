df = pd.read_csv("large.csv", parse_dates=["date"]).groupby([pd.Grouper(key="date", freq="MS"), "city"]).temp.mean().reset_index()
chart = alt.Chart(df).mark_line().encode(x="date", y="temp", color="city")
