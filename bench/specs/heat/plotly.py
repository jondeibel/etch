df = pd.read_csv("seattle-weather.csv", parse_dates=["date"])
chart = px.imshow(df.pivot_table(index=df.date.dt.year, columns=df.date.dt.month, values="temp_max"), text_auto=".1f")
