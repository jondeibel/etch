df = pd.DataFrame([[n, *s.split(";")] for s, n in (l.rsplit(" ", 1) for l in open("stacks.txt"))]).astype({0: int})
chart = px.icicle(df, path=list(df)[1:], values=0, title="Where the time goes")
