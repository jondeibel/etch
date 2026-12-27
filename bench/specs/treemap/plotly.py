df = pd.read_json("flare.json", dtype={"id": str}).fillna({"size": 0})
df["parent"] = df.parent.map("{:.0f}".format, na_action="ignore").fillna("")
chart = px.treemap(df, ids="id", names="name", parents="parent", values="size")
