base = alt.Chart(pd.read_csv("seattle-weather.csv", parse_dates=["date"])).encode(x="month(date):O", y="year(date):O")
chart = base.mark_rect().encode(color="mean(temp_max)") + base.mark_text().encode(text=alt.Text("mean(temp_max)", format=".1f"))
