"""Karjääriotsija ehitus: andmebaasist ja lähtefailidest valmis veebileht.

  python build/build.py            -> dist/site/ (GitHub Pages: eraldi HTML, CSS, JS ja andmefailid)
                                      dist/karjaariotsija.html (üks fail arvutisse)
                                      dist/karjaariotsija_artifact.html (üks fail Claude'i lehe jaoks)
Lehe kood pakitakse kokku (märkused ja kohalikud nimed kaovad), kui esbuild on olemas: npm i -g esbuild@0.28.2 või
muutuja ESBUILD. PAKI=1 nõuab pakkimist, PAKI=0 jätab koodi loetavaks (vigade otsimiseks).
GitHub Actions käivitab selle iga muudatuse järel (.github/workflows/)."""
import base64, hashlib, json, os, re, shutil, subprocess, sys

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


def paki(tekst, liik):
    """Pakib JS- või CSS-koodi kokku. Failidel on ühine globaalne skoop, seepärast jäävad ülemise taseme nimed alles."""
    tahan = os.environ.get("PAKI", "")
    prog = os.environ.get("ESBUILD") or shutil.which("esbuild")
    if tahan == "0" or not prog:
        if tahan == "1":
            sys.exit("PAKI=1, aga esbuild puudub (npm i -g esbuild@0.28.2)")
        return tekst
    r = subprocess.run([prog, "--minify", "--charset=utf8", "--legal-comments=none", f"--loader={liik}", "--log-level=error"],
                       input=tekst, capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        sys.exit(f"esbuild ({liik}): {r.stderr[:800]}")
    return r.stdout.strip() + "\n"


def paki_html(tekst):
    """Eemaldab HTML-i märkused (v.a asenduskohad) ja ridade taanded."""
    tekst = re.sub(r"<!--(?!(?:CSS|SCRIPTS|MNOTE|LOCAL)-->).*?-->", "", tekst, flags=re.S)
    return re.sub(r"\n\s+", "\n", tekst)


def google_voti():
    """Google'i kaardi API võti (GitHubi saladus GOOGLE_MAPS_KEY). Läheb ainult avalikule veebilehele, mitte üksikfailidesse."""
    v = os.environ.get("GOOGLE_MAPS_KEY", "").strip()
    if v and not re.fullmatch(r"[A-Za-z0-9_-]{30,60}", v):
        print("HOIATUS: GOOGLE_MAPS_KEY ei ole API võtme kujul, leht ehitatakse ilma selleta.")
        return ""
    return v


def main():
    mall, stiilid = paki_html(loe("index.html")), {n: paki(loe("css", n + ".css"), "css") for n in ("style", "lisad")}
    css = "".join(stiilid.values())
    skriptid = {n: paki(loe("js", n + ".js"), "js") for n in SKRIPTID}
    data, varu, seis, geo, datajs = andmed()
    net = open(NET, "rb").read()
    logo = loe("img", "google-maps.svg")
    site = os.path.join(DIST, "site")
    shutil.rmtree(site, ignore_errors=True)
    os.makedirs(os.path.join(site, "data"))
    shutil.copytree(os.path.join(WEB, "img"), os.path.join(site, "img"))
    for k, failid in (("css", stiilid), ("js", skriptid)):
        os.makedirs(os.path.join(site, k))
        for n, x in failid.items():
            open(os.path.join(site, k, f"{n}.{k}"), "w", encoding="utf-8").write(x)
    open(os.path.join(site, "data", "data.js"), "w", encoding="utf-8").write(datajs)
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
