df = pd.read_json("movies.json").groupby("Major Genre")["Worldwide Gross"].sum().nlargest(10).reset_index(name="gross")
chart = ggplot(df.rename(columns={"Major Genre": "genre"}), aes("reorder(genre, gross)", "gross")) + geom_col() + coord_flip()
