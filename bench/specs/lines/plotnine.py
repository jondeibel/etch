chart = ggplot(pd.read_csv("stocks.csv", parse_dates=["date"]), aes("date", "price", color="symbol")) + geom_line()
