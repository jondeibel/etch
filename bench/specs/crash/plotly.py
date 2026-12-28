chart = px.line(pd.read_csv("stocks.csv", parse_dates=["date"]), x="date", y="price", color="symbol", title="The 2008 crash hit all five")
chart.add_vrect("2008-09-01", "2009-03-31", annotation_text="The crash", fillcolor="gray", opacity=.2)
