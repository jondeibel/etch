chart = px.line(pd.read_csv("stocks.csv", parse_dates=["date"]), x="date", y="price", color="symbol")
