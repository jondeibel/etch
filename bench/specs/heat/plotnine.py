df = pd.read_csv("seattle-weather.csv", parse_dates=["date"])
df = df.groupby([df.date.dt.year.rename("year"), df.date.dt.month.rename("month")]).temp_max.mean().reset_index()
chart = ggplot(df, aes("factor(month)", "factor(year)", fill="temp_max")) + geom_tile() + geom_text(aes(label="temp_max"), format_string="{:.1f}")
