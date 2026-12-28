"""Karjääriotsija API (FastAPI) – samad arvutused, mis Pythoni skriptides leia_karjaar.py ja projekt.py.

Käivitamine arvutis:   pip install -r api/requirements.txt
                       uvicorn api.main:app --reload        (repositooriumi juurkaustast)
Dokumentatsioon:       http://127.0.0.1:8000/docs
Render.com:            render.yaml (tasuta veebiteenus); veebileht kasutab API-t, kui GitHubis on seatud muutuja KARJAAR_API_URL."""
import datetime, math, os, sqlite3, sys, tempfile, threading
from types import SimpleNamespace
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import ettevotted  # noqa: E402
import leia_karjaar as lk  # noqa: E402
import projekt as pj  # noqa: E402

app = FastAPI(title="Karjääriotsija API", version="1.0",
              description="Krister Leppiku projekt. Odavaim või lähim karjäär tee- ja kõnniteeehituse materjalile Eestis "
                          "(hind + vedu mööda teid, praamid saartele, maavaravarud).")
app.add_middleware(CORSMiddleware, allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","), allow_methods=["GET", "POST"],
                   allow_headers=["*"])

_lock = threading.Lock()
_db = sqlite3.connect(lk.DB, check_same_thread=False)
_pr = lk.Praamid(_db)            # laadib teedevõrgu üks kord
_nimi2id = {n: i for i, n in _db.execute("SELECT id, nimi FROM karjaar")}


def _grupp(t):
    g = pj.grupp(str(t))
    if g is None:
        raise HTTPException(422, f"Tundmatu toode „{t}“. Valikud: {', '.join(pj.GRUPID)}")
    return pj.GRUPID[g]


def _ettevotted(nimed):
    try:
        return ettevotted.vali(_db, nimed)
    except ValueError as e:
        raise HTTPException(422, str(e))


ETTEVOTTED = Field(default_factory=list, description="ainult nende ettevõtete karjäärid (tunnus või osa nimest); tühi = kõik",
                   examples=[["trev-2-grupp"]])


class Otsing(BaseModel):
    lat: float = Field(..., examples=[59.18])
    lon: float = Field(..., examples=[25.17])
    toode: str = Field(..., description="tootegrupp (nimi, osa nimest või number 0–9)", examples=["Purustatud kruus"])
    fraktsioon: str = Field("", examples=["0/32"])
    la: Optional[int] = Field(None, description="maksimaalne LA-klass")
    pesu: Optional[str] = Field(None, description="pestud / pesemata")
    kogus: float = 0
    veokulu: float = 0.20
    koorem: float = 25.0
    lahim: bool = False
    ilma_lati: bool = False
    ettevotted: List[str] = ETTEVOTTED
    top: int = 20


class Kiht(BaseModel):
    toode: str
    fraktsioon: str = ""
    paksus_cm: float = 15
    laius_m: float = 6
    la: Optional[int] = None
    pesu: str = ""
    puistetihedus: Optional[float] = None
    tihendustegur: Optional[float] = None


class Loik(BaseModel):
    nimi: str
    algus: List[float] = Field(..., description="[lat, lon]")
    lopp: Optional[List[float]] = None
    pikkus_m: Optional[float] = None
    kihid: List[Kiht]


class Projekt(BaseModel):
    loigud: Optional[List[Loik]] = None
    csv: Optional[str] = Field(None, description="või projektifail CSV-na (sama vorming mis projekt_naidis.csv)")
    veokulu: float = 0.20
    koorem: float = 25.0
    uks_karjaar: bool = False
    ilma_lati: bool = False
    ettevotted: List[str] = ETTEVOTTED


@app.get("/api/tervis")
def tervis():
    return {"ok": True, "karjaare": _db.execute("SELECT COUNT(*) FROM karjaar").fetchone()[0], "teedevork": bool(_pr.vork), "kuupaev": datetime.date.today().isoformat()}


@app.get("/api/tooted")
def tooted():
    out = []
    for g in pj.GRUPID:
        fr = sorted({lk.norm_fr(r[0]) for r in _db.execute("SELECT fraktsioon FROM toode WHERE tootegrupp=? AND fraktsioon<>''", (g,))},
                    key=lambda f: [float(x.replace(",", ".")) for x in f.split("/") if x.replace(",", ".").replace(".", "").isdigit()] or [0])
        out.append({"toode": g, "fraktsioonid": fr})
    return out


@app.get("/api/ettevotted")
def ettevotete_loend():
    return [{"tunnus": t, "nimi": x["nimi"], "karjaare": len(x["id"])}
            for t, x in sorted(ettevotted.loend(_db).items(), key=lambda z: (-len(z[1]["id"]), z[0]))]


@app.post("/api/otsi")
def otsi(o: Otsing):
    toode = _grupp(o.toode)
    fr = lk.norm_fr(o.fraktsioon) if o.fraktsioon else ""
    with _lock:
        read, paringul, la_teadmata, tz = lk.otsi(_db, _pr, toode, fr, o.lat, o.lon, o.la, o.pesu or None, o.veokulu, o.koorem,
                                                  o.ilma_lati, _ettevotted(o.ettevotted))
        read.sort(key=(lambda r: r[10]) if o.lahim else (lambda r: r[0]))
        tul = []
        for kokku, km, hind, vedu, nimi, t, op, qlat, qlon, src, tee, minutid, hinnang, rt in read[: max(1, min(o.top, 200))]:
            kid = _nimi2id.get(nimi)
            v = lk.varu(_db, kid, toode) if kid else None
            tul.append({"karjaar_id": kid, "nimi": nimi, "toode": t, "hind": hind, "vedu": round(vedu, 3), "kokku": round(kokku, 3),
                        "tee_km": round(tee, 2), "min": round(minutid, 1) if minutid is not None else None, "hinnanguline": hinnang,
                        "praamid": rt["praamid"], "praami_tasu": round(rt["tasu"], 3), "myyja": op, "allikas": src, "lat": qlat, "lon": qlon,
                        "summa": round(kokku * o.kogus, 2) if o.kogus else None,
                        "varu": {k: (round(x) if x is not None else None) for k, x in v.items()} if v else None,
                        "varu_hoiatus": bool(v and o.kogus and (o.kogus > v["kaevandatav"] or (v["vaba"] is not None and o.kogus > v["vaba"])))})
    return {"toode": toode, "fraktsioon": fr, "tsoon": tz, "tulemused": tul,
            "paringul": [{"nimi": n, "km": round(k, 1), "myyja": op} for n, (k, op) in sorted(paringul.items(), key=lambda x: x[1][0])[:10]],
            "la_teadmata": len(la_teadmata), "teekond": "mööda teid" if _pr.vork else "linnulend × 1,3"}


def _loigud(p: Projekt):
    if p.csv:
        with tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False, encoding="utf-8") as f:
            f.write(p.csv)
        try:
            return pj.loe_projekt(f.name)
        finally:
            os.unlink(f.name)
    if not p.loigud:
        raise HTTPException(422, "Anna loigud või csv.")
    out = []
    for s in p.loigud:
        kihid = [pj.kiht(pj.GRUPID.index(_grupp(k.toode)), lk.norm_fr(k.fraktsioon) if k.fraktsioon else "", k.paksus_cm, k.laius_m,
                         k.la, k.pesu, k.puistetihedus, k.tihendustegur) for k in s.kihid]
        out.append({"nimi": s.nimi, "a": tuple(s.algus[:2]), "b": tuple(s.lopp[:2]) if s.lopp else None, "pikkus": s.pikkus_m, "B": None,
                    "kihid": kihid})
    return out, []


def _arvuta(p: Projekt):
    loigud, hoiatus = _loigud(p)
    a = SimpleNamespace(veokulu=p.veokulu, koorem=p.koorem, uks_karjaar=p.uks_karjaar, ilma_lati=p.ilma_lati, kandidaate=0,
                        ilma_google=True, ettevote=p.ettevotted)
    with _lock:
        _ettevotted(p.ettevotted)        # tundmatu nimi annab veateate 422
        read, hoiatus, _ = pj.arvuta(_db, _pr, loigud, a, None, hoiatus)
    return read, hoiatus, a


@app.post("/api/projekt")
def projekt(p: Projekt):
    read, hoiatus, a = _arvuta(p)
    ok = [r for r in read if r["valik"]]
    rows = [{"loik": r["s"]["nimi"], "kiht": r["li"] + 1, "materjal": r["voti"], "t": round(r["t"], 1), "m3": round(r["m3"], 1),
             "karjaar_id": r["valik"]["id"] if r["valik"] else None, "karjaar": r["valik"]["nimi"] if r["valik"] else None,
             "myyja": r["valik"]["op"] if r["valik"] else None, "hind": r["valik"]["hind"] if r["valik"] else None,
             "vedu": round(r["valik"]["vedu"], 3) if r["valik"] else None, "tee_km": round(r["valik"]["tee"], 2) if r["valik"] else None,
             "praamid": r["valik"]["rt"]["praamid"] if r["valik"] else [], "summa": round(r["valik"]["kokku"] * r["t"], 2) if r["valik"] else None}
            for r in read]
    mat = sum(r["valik"]["hind"] * r["t"] for r in ok)
    ved = sum(r["valik"]["vedu"] * r["t"] for r in ok)
    return {"read": rows, "hoiatused": hoiatus, "kokku": {"materjal": round(mat, 2), "vedu": round(ved, 2), "kokku": round(mat + ved, 2),
            "tonni": round(sum(r["t"] for r in ok), 1), "veokoormat": sum(math.ceil(r["t"] / a.koorem) for r in ok)}}


@app.post("/api/projekt/xlsx")
def projekt_xlsx(p: Projekt):
    read, hoiatus, a = _arvuta(p)
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "projekt.xlsx")
        pj.kirjuta_xlsx(f, "projekt", read, a, hoiatus, None, None)
        data = open(f, "rb").read()
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": 'attachment; filename="projekt_tulemus.xlsx"'})
