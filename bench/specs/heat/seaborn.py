df = pd.read_csv("seattle-weather.csv", parse_dates=["date"])
sns.heatmap(df.pivot_table(index=df.date.dt.year, columns=df.date.dt.month, values="temp_max"), annot=True, fmt=".1f")
