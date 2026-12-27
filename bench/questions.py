"""Twelve plain questions and the numbers a right picture has to show, worked out with pandas alone."""
import pandas as pd
def read(d):
    j, c = lambda f: pd.read_json(d + f), lambda f: pd.read_csv(d + f)
    m, g, p, b = j("movies.json"), j("gapminder.json"), j("penguins.json"), j("barley.json")
    s, w = c("stocks.csv"), c("seattle-weather.csv")
    s["date"], w["date"] = pd.to_datetime(s.date, format="%b %d %Y"), pd.to_datetime(w.date)
    return m, g, p, b, s, w
ASK = [
    ("movies.json", "Horizontal bars of the 10 genres (Major Genre) with the highest total Worldwide Gross, largest first. Leave out movies without a genre."),
    ("movies.json", "Bars of how many movies have each MPAA Rating. Leave out movies without a rating."),
    ("stocks.csv", "Lines of the average price per calendar year for each symbol."),
    ("stocks.csv", "Lines of each symbol's price as a percentage of its own first price, for every month in the file."),
    ("seattle-weather.csv", "A heatmap of the average temp_max by month (across) and year (down)."),
    ("seattle-weather.csv", "Bars of the total precipitation in each calendar month (January to December), all years added together."),
    ("seattle-weather.csv", "A line of the running total of precipitation, day by day, during 2015."),
    ("seattle-weather.csv", "Stacked bars with one bar per year, showing what percentage of that year's days had each kind of weather."),
    ("penguins.json", "Bars of the median Body Mass (g) for each Species, side by side for MALE and FEMALE. Leave out penguins of any other or missing sex."),
    ("gapminder.json", "Bars of the 10 countries whose life_expect rose the most between 1955 and 2005, showing the rise in years, largest first."),
    ("barley.json", "Dots of the average yield at each site, one dot for 1931 and one for 1932, coloured by year."),
    ("gapminder.json", "Lines of the average fertility per year, weighted by pop, for each cluster."),
]
def truth(d):
    m, g, p, b, s, w = read(d)
    s = s.sort_values("date"); y15 = w[w.date.dt.year == 2015]
    g5 = g.pivot(index="country", columns="year", values="life_expect")
    sex = p[p.Sex.isin(["MALE", "FEMALE"])]
    f = g.assign(x=g.fertility * g["pop"]).groupby(["cluster", "year"])[["x", "pop"]].sum()
    return [list(map(float, a)) for a in (
        m.groupby("Major Genre")["Worldwide Gross"].sum().nlargest(10),
        m["MPAA Rating"].dropna().value_counts(),
        s.groupby(["symbol", s.date.dt.year]).price.mean(),
        s.price / s.groupby("symbol").price.transform("first") * 100,
        w.groupby([w.date.dt.year, w.date.dt.month]).temp_max.mean(),
        w.groupby(w.date.dt.month).precipitation.sum(),
        y15.precipitation.cumsum(),
        (w.groupby([w.date.dt.year, "weather"]).size() / w.groupby(w.date.dt.year).size() * 100),
        sex.groupby(["Species", "Sex"])["Body Mass (g)"].median(),
        (g5[2005] - g5[1955]).nlargest(10),
        b.groupby(["site", "year"])["yield"].mean(),
        f.x / f["pop"])]
if __name__ == "__main__":
    for (f, q), t in zip(ASK, truth("gallery/data/")): print(len(t), [round(x, 2) for x in t[:4]], q)
