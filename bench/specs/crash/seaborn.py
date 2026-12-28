ax = sns.lineplot(pd.read_csv("stocks.csv", parse_dates=["date"]), x="date", y="price", hue="symbol")
ax.set_title("The 2008 crash hit all five")
ax.axvspan(pd.Timestamp("2008-09-01"), pd.Timestamp("2009-03-31"), color="gray", alpha=.2)
ax.text(pd.Timestamp("2008-09-01"), 720, "The crash")
