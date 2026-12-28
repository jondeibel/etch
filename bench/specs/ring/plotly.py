df = pd.read_csv("seattle-weather.csv", parse_dates=["date"]).query("date.dt.year == 2015")
df["day"], df["span"] = df.date.dt.dayofyear * 360 / 365, df.temp_max - df.temp_min
chart = px.bar_polar(df, r="span", theta="day", base="temp_min", color="temp_max", range_r=[-15, 40], title="A year of Seattle weather")
