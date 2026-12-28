"""Karjääriotsija ehitus: andmebaasist ja lähtefailidest valmis veebileht.

  python build/build.py            -> dist/site/ (GitHub Pages: eraldi HTML, CSS, JS ja andmefailid)
                                      dist/karjaariotsija.html (üks fail arvutisse)
                                      dist/karjaariotsija_artifact.html (üks fail Claude'i lehe jaoks)
GitHub Actions käivitab selle iga muudatuse järel (.github/workflows/pages.yml)."""
import base64, json, os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "build"))
import eksport  # noqa: E402

WEB = os.path.join(ROOT, "web")
DIST = os.path.join(ROOT, "dist")
DB = os.path.join(ROOT, "karjaarid.db")
NET = os.path.join(ROOT, "teedevork.bin.gz")
MNOTE_LOCAL = "Kaardi- ja satelliidikiht töötavad arvutisse salvestatud failis (karjaariotsija.html). Siin veebilehel blokeerib turvapiirang välised kaardipildid."
MNOTE_ART = ("Kaardi-, satelliidi- ja mäeeraldiste kiht töötavad avalikul veebilehel (dreammmest.github.io/karjaariotsija) ja arvutisse "
             "salvestatud failis. Siin blokeerib turvapiirang välised kaardipildid.")


def j(x):
    return json.dumps(x, ensure_ascii=False, separators=(",", ":"))


def loe(*p):
    return open(os.path.join(WEB, *p), encoding="utf-8").read()


def andmed():
    data = eksport.data(DB)
    varu, seis = eksport.varu(DB)
    geo = json.loads(loe("data", "geo.json"))
    api = os.environ.get("KARJAAR_API_URL", "")
    js = (f"const DATA={j(data)};\nconst VARU={j(varu)};\nconst VARUSEIS={j(seis)};\nconst GEO={j(geo)};\n"
          f"window.API_URL=window.API_URL||{j(api)};\n")
    return data, varu, seis, geo, js


def leht(mall, css_tag, scripts, local, mnote, artifact=False):
    s = mall.replace("<!--CSS-->", css_tag).replace("<!--SCRIPTS-->", scripts).replace("<!--MNOTE-->", mnote)
    s = s.replace("<!--LOCAL-->\n", "<script>window.LOCAL=true</script>\n" if local else "")
    return s


def main():
    mall, css, app, dk, lisad, tel, salv = loe("index.html"), loe("css", "style.css") + loe("css", "lisad.css"), loe("js", "app.js"), loe("js", "distantsikaart.js"), loe("js", "lisad.js"), loe("js", "telefon.js"), loe("js", "salvestus.js")
    data, varu, seis, geo, datajs = andmed()
    net = open(NET, "rb").read()
    site = os.path.join(DIST, "site")
    shutil.rmtree(site, ignore_errors=True)
    os.makedirs(os.path.join(site, "data"))
    shutil.copytree(os.path.join(WEB, "css"), os.path.join(site, "css"))
    shutil.copytree(os.path.join(WEB, "js"), os.path.join(site, "js"))
    open(os.path.join(site, "data", "data.js"), "w", encoding="utf-8").write(datajs)
    open(os.path.join(site, "data", "karjaarid.json"), "w", encoding="utf-8").write(j({"DATA": data, "VARU": varu, "VARUSEIS": seis}))
    shutil.copy(os.path.join(WEB, "data", "geo.json"), os.path.join(site, "data", "geo.json"))
    open(os.path.join(site, "data", "teedevork.dat"), "wb").write(net)
    open(os.path.join(site, ".nojekyll"), "w").close()
    open(os.path.join(site, "index.html"), "w", encoding="utf-8").write(leht(
        mall, '<link rel="stylesheet" href="css/style.css">\n<link rel="stylesheet" href="css/lisad.css">', '<script src="data/data.js"></script>\n<script src="js/app.js"></script>\n<script src="js/distantsikaart.js"></script>\n<script src="js/lisad.js"></script>\n<script src="js/telefon.js"></script>\n<script src="js/salvestus.js"></script>',
        True, MNOTE_LOCAL))
    # üksikfailid
    inline = f"<script>\n{datajs}const NETB64=\"{base64.b64encode(net).decode()}\";\n</script>\n<script>\n{app}</script>\n<script>\n{dk}</script>\n<script>\n{lisad}</script>\n<script>\n{tel}</script>\n<script>\n{salv}</script>"
    open(os.path.join(DIST, "karjaariotsija.html"), "w", encoding="utf-8").write(
        leht(mall, f"<style>\n{css}</style>", inline, True, MNOTE_LOCAL))
    open(os.path.join(DIST, "karjaariotsija_artifact.html"), "w", encoding="utf-8").write(
        leht(mall, f"<style>\n{css}</style>", inline, False, MNOTE_ART, artifact=True))
    print(f"valmis: {len(data['Q'])} karjääri, {sum(len(q[10]) for q in data['Q'])} toodet, varud {len(varu)} karjääril (seis {seis})")
    for root, _, files in os.walk(DIST):
        for f in files:
            p = os.path.join(root, f)
            print(f"  {os.path.relpath(p, ROOT)}  {os.path.getsize(p) / 1024:.0f} kB")


if __name__ == "__main__":
    main()
