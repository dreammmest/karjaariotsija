"""Karjääriotsija ehitus: andmebaasist ja lähtefailidest valmis veebileht.

  python build/build.py            -> dist/site/ (GitHub Pages: eraldi HTML, CSS, JS ja andmefailid)
                                      dist/karjaariotsija_google.html (üks fail arvutisse, Google'i võtme väljaga)
                                      dist/karjaariotsija_artifact.html (üks fail Claude'i lehe jaoks)
                                      dist/karjaariotsija_veeb.html (üks fail ilma Google'i võtme väljata)
GitHub Actions käivitab selle iga muudatuse järel (.github/workflows/pages.yml)."""
import base64, json, os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "build"))
import eksport  # noqa: E402

WEB = os.path.join(ROOT, "web")
DIST = os.path.join(ROOT, "dist")
DB = os.path.join(ROOT, "karjaarid.db")
NET = os.path.join(ROOT, "teedevork.bin.gz")
MNOTE_LOCAL = "Kaardi- ja satelliidikiht töötavad arvutisse salvestatud failis (karjaariotsija_google.html). Siin veebilehel blokeerib turvapiirang välised kaardipildid."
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


def leht(mall, css_tag, scripts, local, gkey, mnote, artifact=False):
    s = mall.replace("<!--CSS-->", css_tag).replace("<!--SCRIPTS-->", scripts).replace("<!--MNOTE-->", mnote)
    s = s.replace("<!--LOCAL-->\n", "<script>window.LOCAL=true</script>\n" if local else "")
    s = s.replace("<!--GKEY-->\n", gkey)
    return s


def main():
    mall, css, app, lisad = loe("index.html"), loe("css", "style.css") + loe("css", "lisad.css"), loe("js", "app.js"), loe("js", "lisad.js")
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
        mall, '<link rel="stylesheet" href="css/style.css">\n<link rel="stylesheet" href="css/lisad.css">', '<script src="data/data.js"></script>\n<script src="js/app.js"></script>\n<script src="js/lisad.js"></script>',
        True, "", MNOTE_LOCAL))
    # üksikfailid
    inline = f"<script>\n{datajs}const NETB64=\"{base64.b64encode(net).decode()}\";\n</script>\n<script>\n{app}</script>\n<script>\n{lisad}</script>"
    gkey = open(os.path.join(ROOT, "build", "gkey.html"), encoding="utf-8").read()
    open(os.path.join(DIST, "karjaariotsija_google.html"), "w", encoding="utf-8").write(
        leht(mall, f"<style>\n{css}</style>", inline, True, gkey, MNOTE_LOCAL))
    open(os.path.join(DIST, "karjaariotsija_veeb.html"), "w", encoding="utf-8").write(
        leht(mall, f"<style>\n{css}</style>", inline, True, "", MNOTE_LOCAL))
    open(os.path.join(DIST, "karjaariotsija_artifact.html"), "w", encoding="utf-8").write(
        leht(mall, f"<style>\n{css}</style>", inline, False, "", MNOTE_ART, artifact=True))
    print(f"valmis: {len(data['Q'])} karjääri, {sum(len(q[10]) for q in data['Q'])} toodet, varud {len(varu)} karjääril (seis {seis})")
    for root, _, files in os.walk(DIST):
        for f in files:
            p = os.path.join(root, f)
            print(f"  {os.path.relpath(p, ROOT)}  {os.path.getsize(p) / 1024:.0f} kB")


if __name__ == "__main__":
    main()
