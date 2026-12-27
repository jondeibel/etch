chart = alt.Chart(pd.read_csv("stocks.csv", parse_dates=["date"])).mark_line().encode(x="date", y="price", color="symbol")
