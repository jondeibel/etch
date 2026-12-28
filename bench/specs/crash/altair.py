band = alt.Chart(pd.DataFrame({"a": ["2008-09-01"], "b": ["2009-03-31"], "t": ["The crash"]})).encode(x="a:T")
lines = alt.Chart(pd.read_csv("stocks.csv"), title="The 2008 crash hit all five").mark_line().encode(x="date:T", y="price:Q", color="symbol:N")
chart = band.mark_rect(opacity=.2).encode(x2="b:T") + lines + band.mark_text(align="left", y=8).encode(text="t")
