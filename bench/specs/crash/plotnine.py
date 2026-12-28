a, b = pd.Timestamp("2008-09-01"), pd.Timestamp("2009-03-31")
chart = (ggplot(pd.read_csv("stocks.csv", parse_dates=["date"]), aes("date", "price", color="symbol")) + geom_line() + ggtitle("The 2008 crash hit all five")
  + annotate("rect", xmin=a, xmax=b, ymin=0, ymax=750, alpha=.2) + annotate("text", x=a, y=770, label="The crash"))
