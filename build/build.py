"""Karjääriotsija ehitus: andmebaasist ja lähtefailidest valmis veebileht.

  python build/build.py            -> dist/site/ (GitHub Pages: eraldi HTML, CSS, JS ja andmefailid)
                                      dist/karjaariotsija.html (üks fail arvutisse)
                                      dist/karjaariotsija_artifact.html (üks fail Claude'i lehe jaoks)
GitHub Actions käivitab selle iga muudatuse järel (.github/workflows/pages.yml)."""
import base64, hashlib, json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "build"))
import eksport  # noqa: E402

WEB = os.path.join(ROOT, "web")
DIST = os.path.join(ROOT, "dist")
DB = os.path.join(ROOT, "karjaarid.db")
NET = os.path.join(ROOT, "teedevork.bin.gz")
MNOTE_LOCAL = "Kaardi- ja satelliidikiht töötavad arvutisse salvestatud failis (karjaariotsija.html). Siin veebilehel blokeerib turvapiirang välised kaardipildid."
# laadimise järjekord; failidel on ühine globaalne skoop
SKRIPTID = ["app", "distantsikaart", "lisad", "ettevotted", "google", "liiklus", "nouded", "telefon", "salvestus"]
MNOTE_ART = ("Kaardi-, satelliidi-, Google'i ja mäeeraldiste kiht ning sõiduaeg liikluse järgi töötavad avalikul veebilehel (dreammmest.github.io/karjaariotsija) ja arvutisse "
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


def leht(mall, css_tag, scripts, algus, mnote):
    s = mall.replace("<!--CSS-->", css_tag).replace("<!--SCRIPTS-->", scripts).replace("<!--MNOTE-->", mnote)
    return s.replace("<!--LOCAL-->\n", f"<script>{algus}</script>\n" if algus else "")


def google_voti():
    """Google'i kaardi API võti (GitHubi saladus GOOGLE_MAPS_KEY). Läheb ainult avalikule veebilehele, mitte üksikfailidesse."""
    v = os.environ.get("GOOGLE_MAPS_KEY", "").strip()
    if v and not re.fullmatch(r"[A-Za-z0-9_-]{30,60}", v):
        print("HOIATUS: GOOGLE_MAPS_KEY ei ole API võtme kujul, leht ehitatakse ilma selleta.")
        return ""
    return v


def main():
    mall, css = loe("index.html"), loe("css", "style.css") + loe("css", "lisad.css")
    skriptid = {n: loe("js", n + ".js") for n in SKRIPTID}
    data, varu, seis, geo, datajs = andmed()
    net = open(NET, "rb").read()
    logo = loe("img", "google-maps.svg")
    site = os.path.join(DIST, "site")
    shutil.rmtree(site, ignore_errors=True)
    os.makedirs(os.path.join(site, "data"))
    for k in ("css", "js", "img"):
        shutil.copytree(os.path.join(WEB, k), os.path.join(site, k))
    open(os.path.join(site, "data", "data.js"), "w", encoding="utf-8").write(datajs)
    open(os.path.join(site, "data", "karjaarid.json"), "w", encoding="utf-8").write(j({"DATA": data, "VARU": varu, "VARUSEIS": seis}))
    shutil.copy(os.path.join(WEB, "data", "geo.json"), os.path.join(site, "data", "geo.json"))
    open(os.path.join(site, "data", "teedevork.dat"), "wb").write(net)
    open(os.path.join(site, ".nojekyll"), "w").close()
    # versioon failide aadressis, et brauser ei võtaks pärast uuendust osa faile vahemälust
    v = hashlib.sha1("".join([css, datajs, *skriptid.values()]).encode()).hexdigest()[:8]
    voti = google_voti()
    algus = 'window.LOCAL=true;window.GLOGO="img/google-maps.svg"' + (f";window.GOOGLE_KEY={j(voti)}" if voti else "")
    open(os.path.join(site, "index.html"), "w", encoding="utf-8").write(leht(
        mall, "\n".join(f'<link rel="stylesheet" href="css/{n}.css?v={v}">' for n in ("style", "lisad")),
        "\n".join(f'<script src="{p}.js?v={v}"></script>' for p in ["data/data", *(f"js/{n}" for n in SKRIPTID)]), algus, MNOTE_LOCAL))
    # üksikfailid
    inline = f"<script>\n{datajs}const NETB64=\"{base64.b64encode(net).decode()}\";\n</script>\n" + "\n".join(f"<script>\n{x}</script>" for x in skriptid.values())
    logo64 = base64.b64encode(logo.encode()).decode()
    open(os.path.join(DIST, "karjaariotsija.html"), "w", encoding="utf-8").write(
        leht(mall, f"<style>\n{css}</style>", inline, f'window.LOCAL=true;window.GLOGO="data:image/svg+xml;base64,{logo64}"', MNOTE_LOCAL))
    open(os.path.join(DIST, "karjaariotsija_artifact.html"), "w", encoding="utf-8").write(
        leht(mall, f"<style>\n{css}</style>", inline, "", MNOTE_ART))
    print(f"valmis: {len(data['Q'])} karjääri, {sum(len(q[10]) for q in data['Q'])} toodet, varud {len(varu)} karjääril (seis {seis})")
    for root, _, files in os.walk(DIST):
        for f in files:
            p = os.path.join(root, f)
            print(f"  {os.path.relpath(p, ROOT)}  {os.path.getsize(p) / 1024:.0f} kB")


if __name__ == "__main__":
    main()
