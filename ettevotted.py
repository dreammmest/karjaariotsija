"""Kaevandavad ettevõtted: loa omanike ja müüjate nimekujudest üks loend.

Maavarade registris on sama ettevõte kirjas mitmel kujul (AS TREV-2 Grupp, AS Trev-2 Grupp; Kiirkandur AS, aktsiaselts
KIIRKANDUR). loend(db) koondab need kokku ja annab iga ettevõtte kohta püsiva tunnuse, nime ja karjääride id-d.
Karjäär kuulub ettevõttele, kui ettevõte on loa omanik või müüb selle karjääri tooteid.
Eraisikutest loa omanikud on ühe nimetuse „Eraisikud“ all.

Loendi vaatamine:   python ettevotted.py [osa nimest]"""
import re
import sqlite3
import unicodedata

VORM = {"as": "AS", "aktsiaselts": "AS", "oü": "OÜ", "osaühing": "OÜ", "sia": "SIA", "fie": "FIE", "z/s": "z/s"}
# registris olev kirjaviga ja äriregistri järgi kehtetu nimi (sama registrikood 10156772)
PARANDUS = {"Sakra OÜkorrast": "Sakra OÜ", "AS Kunda Nordic Tsement": "Heidelberg Materials Kunda AS",
            "Kunda Nordic Tsement AS": "Heidelberg Materials Kunda AS"}
ASUTUS = re.compile(r"valitsus|valitus|ministeerium|keskus|pašvaldība|sihtasutus|\btalu\b", re.I)
ERA = ("eraisikud", "Eraisikud")


def tunnus(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def osadeks(tekst):
    """Registri tekst üksikuteks nimedeks: „a) VKG Kaevandused OÜ; b) …“, „AS Tariston (loa omanik)“."""
    tekst = re.sub(r"\([^)]*\)", "", tekst or "")
    return [x for x in (re.sub(r"^[a-z]\)\s*", "", y.strip()).strip() for y in tekst.split(";")) if x]


def nimi(tekst):
    """(tunnus, nimi, õiguslik vorm); vorm on alati nime lõpus ja lühendina: „osaühing MOREEN“ -> MOREEN, OÜ."""
    sona = re.sub(r'[„“”"]', " ", PARANDUS.get(tekst, tekst)).split()
    vorm = ""
    if len(sona) > 1 and sona[0].lower() in VORM:
        vorm = VORM[sona.pop(0).lower()]
    elif len(sona) > 1 and sona[-1].lower() in VORM:
        vorm = VORM[sona.pop().lower()]
    n = " ".join(sona)
    if n.lower() == "eraisik" or (not vorm and len(sona) == 2 and not ASUTUS.search(n)):
        return ERA + ("",)
    return tunnus(n), n, vorm


def loend(db):
    """{tunnus: {"nimi": …, "id": {karjääride id-d}}}"""
    out, kujud = {}, {}
    for tekst, kid, myyja in [(k, i, 0) for i, k in db.execute("SELECT id, kaevandaja FROM karjaar")] + \
                             [(o, i, 1) for i, o in db.execute("SELECT DISTINCT karjaar_id, operaator FROM toode")]:
        for osa in osadeks(tekst):
            t, n, vorm = nimi(osa)
            out.setdefault(t, set()).add(kid)
            k = kujud.setdefault(t, {}).setdefault(f"{n} {vorm}".strip(), [0, 0])
            k[0] = max(k[0], myyja)
            k[1] += 1
    # nimekuju: eelista hinnakirja kuju, siis tavalist (mitte läbiva suurtähega) ja sagedasemat
    def parim(k):
        return max(sorted(k), key=lambda x: (k[x][0], not x.rsplit(" ", 1)[0].isupper(), k[x][1]))
    return {t: {"nimi": parim(kujud[t]), "id": out[t]} for t in out}


def vali(db, nimed):
    """Kasutaja antud nimed (tunnus või osa nimest) -> lubatud karjääride id-d; None = kõik. Tundmatu nimi annab ValueError-i."""
    nimed = [n.strip() for x in ([nimed] if isinstance(nimed, str) else nimed or []) for n in x.split(",") if n.strip()]
    if not nimed:
        return None
    kõik, ids = loend(db), set()
    for n in nimed:
        t = nimi(n)[0] if tunnus(n) not in kõik else tunnus(n)
        leitud = [t] if t in kõik else [k for k in kõik if tunnus(n) and tunnus(n) in k]
        if len(leitud) != 1:
            raise ValueError(f"Ettevõtet „{n}“ ei leitud." if not leitud else
                             f"„{n}“ sobib mitmele: {', '.join(sorted(kõik[k]['nimi'] for k in leitud)[:12])}.")
        ids |= kõik[leitud[0]]["id"]
    return ids


if __name__ == "__main__":
    import os
    import sys
    L = loend(sqlite3.connect(os.path.join(os.path.dirname(os.path.abspath(__file__)), "karjaarid.db")))
    otsing = tunnus(" ".join(sys.argv[1:]))
    for t, x in sorted(L.items(), key=lambda z: (-len(z[1]["id"]), z[0])):
        if otsing in t:
            print(f"{len(x['id']):4}  {x['nimi']}  [{t}]")
