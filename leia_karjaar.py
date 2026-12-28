"""Leia odavaim või lähim karjäär.

PyCharmis: vajuta Run. Programm küsib toote, fraktsiooni, koordinaadid ja koguse.
Käsurealt: python leia_karjaar.py "Purustatud kruus" 0/32 59.18 25.17 [--kogus 500] [--veokulu 0.20] [--lahim]
           [--la 30]  (ainult tooted, mille LA-klass on teada ja <= 30)   [--pesu pestud|pesemata]
           [--ettevote TREV-2 --ettevote Moreen]  (ainult nende ettevõtete karjäärid)
Andmebaas karjaarid.db peab olema samas kaustas.

Teekonna pikkus ja sõiduaeg arvutatakse mööda teid (teedevõrk failis teedevork.bin.gz samas kaustas).
"""
import argparse
import datetime
import json
import math
import os
import re
import sqlite3
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ettevotted  # noqa: E402

DB = os.path.join(HERE, "karjaarid.db")
KEY_FILE = os.path.join(HERE, "google_api_key.txt")
ROUTES_URL = "https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix"
GOOGLE = False  # Google Routes API võtmega teekonna täpsustus on hetkel välja lülitatud
CACHE_DAYS = 90
# karjääri/objekti kaugus lähimast teest ja tagavara-arvutus ilma teedevõrguta: tee km ≈ 1,3 × linnulend
TEGUR = 1.3


def loe_voti(interaktiivne):
    """Google API võti: keskkonnamuutuja -> fail -> küsimine (interaktiivselt). Hetkel välja lülitatud (GOOGLE = False)."""
    if not GOOGLE:
        return None
    v = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()
    if v:
        return v
    if os.path.exists(KEY_FILE):
        v = open(KEY_FILE, encoding="utf8").read().strip()
        if v:
            return v
    if interaktiivne:
        v = input("Google Maps API võti tegeliku teekonna jaoks (Enter = jätka ilma): ").strip()
        if v:
            with open(KEY_FILE, "w", encoding="utf8") as f:
                f.write(v)
            print(f"Võti salvestatud: {KEY_FILE}")
            return v
    return None


def vahemalu_tabel(db):
    db.execute("""CREATE TABLE IF NOT EXISTS teekond_vahemalu(
        o_lat REAL, o_lon REAL, d_lat REAL, d_lon REAL, km REAL, minutid REAL, kuupaev TEXT,
        PRIMARY KEY(o_lat, o_lon, d_lat, d_lon))""")


def google_teekonnad(db, voti, lat, lon, sihid):
    """sihid: list (d_lat, d_lon). Tagastab dict (d_lat, d_lon) -> (km, minutid) või None (teed ei leitud)."""
    vahemalu_tabel(db)
    o_lat, o_lon = round(lat, 4), round(lon, 4)
    piir = (datetime.date.today() - datetime.timedelta(days=CACHE_DAYS)).isoformat()
    tulem, puudu = {}, []
    for d in sihid:
        r = db.execute("SELECT km, minutid FROM teekond_vahemalu WHERE o_lat=? AND o_lon=? AND d_lat=? AND d_lon=? AND kuupaev>=?",
                       (o_lat, o_lon, d[0], d[1], piir)).fetchone()
        if r:
            tulem[d] = None if r[0] is None else (r[0], r[1])
        else:
            puudu.append(d)
    for i in range(0, len(puudu), 25):
        osa = puudu[i:i + 25]
        keha = {
            "origins": [{"waypoint": {"location": {"latLng": {"latitude": lat, "longitude": lon}}}}],
            "destinations": [{"waypoint": {"location": {"latLng": {"latitude": d[0], "longitude": d[1]}}}} for d in osa],
            "travelMode": "DRIVE",
            "routingPreference": "TRAFFIC_UNAWARE",
        }
        req = urllib.request.Request(ROUTES_URL, data=json.dumps(keha).encode(), method="POST", headers={
            "Content-Type": "application/json",
            "X-Goog-Api-Key": voti,
            "X-Goog-FieldMask": "originIndex,destinationIndex,status,condition,distanceMeters,duration",
        })
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                elemendid = json.loads(resp.read().decode())
        except urllib.error.HTTPError as e:
            try:
                viga = json.loads(e.read().decode()).get("error", {}).get("message", "")
            except Exception:
                viga = ""
            raise RuntimeError(f"Google Routes API viga {e.code}: {viga or e.reason}")
        except urllib.error.URLError as e:
            raise RuntimeError(f"Google Routes API pole kättesaadav: {e.reason}")
        for el in elemendid:
            d = osa[el.get("destinationIndex", 0)]
            if el.get("condition") == "ROUTE_EXISTS" and "distanceMeters" in el:
                km = el["distanceMeters"] / 1000
                minutid = float(str(el.get("duration", "0s")).rstrip("s") or 0) / 60
                tulem[d] = (km, minutid)
            else:
                km = minutid = None
                tulem[d] = None
            db.execute("INSERT OR REPLACE INTO teekond_vahemalu VALUES(?,?,?,?,?,?,?)",
                       (o_lat, o_lon, d[0], d[1], km, minutid, datetime.date.today().isoformat()))
        db.commit()
    return tulem


def hav(a, b, c, d):
    r = math.radians
    x = math.sin(r(c - a) / 2) ** 2 + math.cos(r(a)) * math.cos(r(c)) * math.sin(r(d - b) / 2) ** 2
    return 2 * 6371.0088 * math.asin(math.sqrt(x))


# ---------- saared ja praamid ----------
def _in_ring(r, x, y):
    c = False
    j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i]; xj, yj = r[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


def _in_poly(geom, x, y):
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    return any(_in_ring(p[0], x, y) and not any(_in_ring(h, x, y) for h in p[1:]) for p in polys)


def _min_d(geom, x, y):
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    return min((c[0] - x) ** 2 * 0.28 + (c[1] - y) ** 2 for p in polys for c in p[0])


class Teedevork:
    """OpenStreetMapi teedevõrk (fail teedevork.bin.gz samas kaustas): lühim tee mööda teid, praamid servadena."""
    FAIL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "teedevork.bin.gz")

    def __init__(self, praamid):
        import array, gzip, struct
        b = gzip.open(self.FAIL, "rb").read()
        N, E, P = struct.unpack_from("<III", b, 0)
        o = 12
        la = array.array("i"); la.frombytes(b[o:o + 4 * N]); o += 4 * N
        lo = array.array("i"); lo.frombytes(b[o:o + 4 * N]); o += 4 * N
        if sys.byteorder != "little":
            la.byteswap(); lo.byteswap()
        self.lat = [x / 1e5 for x in la]
        self.lon = [x / 1e5 for x in lo]
        self.adj = [[] for _ in range(N)]
        for i in range(E):
            u, v, dl, t, _gs, _gc = struct.unpack_from("<IIHHIH", b, o); o += 18
            L = dl * 10.0
            self.adj[u].append((v, L, float(t), -1))
            self.adj[v].append((u, L, float(t), -1))
        self.grid = {}
        for i in range(N):
            self.grid.setdefault((int(self.lat[i] // 0.02), int(self.lon[i] // 0.04)), []).append(i)
        self.praamid = []
        for f in praamid:
            A, B = self.lahim(f["lata"], f["lona"]), self.lahim(f["latb"], f["lonb"])
            if A and B:
                j = len(self.praamid)
                self.praamid.append(f)
                self.adj[A[0]].append((B[0], f["km"] * 1000, f["min"] * 60.0, 2 * j))      # A->B
                self.adj[B[0]].append((A[0], f["km"] * 1000, f["min"] * 60.0, 2 * j + 1))  # B->A
        self._vahemalu = {}

    def lahim(self, lat, lon, maxr=12):
        ci, cj, c = int(lat // 0.02), int(lon // 0.04), math.cos(math.radians(lat))
        best, bd = None, float("inf")
        for r in range(maxr + 1):
            for i in range(ci - r, ci + r + 1):
                for j in range(cj - r, cj + r + 1):
                    if max(abs(i - ci), abs(j - cj)) != r:
                        continue
                    for n in self.grid.get((i, j), ()):
                        d = ((self.lat[n] - lat) * 110.57) ** 2 + ((self.lon[n] - lon) * 111.32 * c) ** 2
                        if d < bd:
                            bd, best = d, n
            if best is not None and math.sqrt(bd) < r * 0.02 * 110.57:
                break
        return (best, math.sqrt(bd)) if best is not None else None

    def koik(self, lat, lon, veokulu, koorem):
        """Dijkstra objektist: iga sõlme kohta (tee m, aeg s, praamitasu €/t, praami km, praami min, praamid)."""
        import heapq
        key = (round(lat, 5), round(lon, 5), veokulu, koorem)
        if key in self._vahemalu:
            return self._vahemalu[key]
        s = self.lahim(lat, lon)
        if not s:
            return None
        r = max(veokulu, 0.01)
        best = {s[0]: 0.0}
        info = {s[0]: (0.0, 0.0, 0.0, 0.0, 0.0, ())}
        h = [(0.0, s[0])]
        while h:
            d, u = heapq.heappop(h)
            if d > best.get(u, float("inf")):
                continue
            ro, tm, fee, fk, fm, fr = info[u]
            for v, L, t, fe in self.adj[u]:
                if fe < 0:
                    w, nro, nfee, nfk, nfm, nfr = L, ro + L, fee, fk, fm, fr
                else:
                    f = self.praamid[fe // 2]
                    c = f["pilet"] / 1.24 * 2 / koorem
                    w = c / r * 1000 + (f["min"] + 30) * 800      # praami valikul ka sõidu- ja ooteaeg
                    # materjal liigub objekti poolt läbitud suunale vastupidi
                    nimi = f["nimi"] if fe % 2 else "–".join(reversed(f["nimi"].split("–")))
                    nro, nfee, nfk, nfm, nfr = ro, fee + c, fk + f["km"], fm + f["min"], fr + (nimi,)
                nd = d + w
                if nd < best.get(v, float("inf")):
                    best[v] = nd
                    info[v] = (nro, tm + t, nfee, nfk, nfm, nfr)
                    heapq.heappush(h, (nd, v))
        res = (s, info)
        if len(self._vahemalu) > 40:
            self._vahemalu.pop(next(iter(self._vahemalu)))
        self._vahemalu[key] = res
        return res

    def teekond(self, a, b, tegur, veokulu, koorem):
        r = self.koik(a[0], a[1], veokulu, koorem)
        q = self.lahim(b[0], b[1])
        if not r or not q or q[0] not in r[1]:
            return None
        (s, info), (n, qd) = r, q
        ro, tm, fee, fk, fm, fr = info[n]
        sisse = (s[1] + qd) * tegur
        auto = ro / 1000 + sisse
        return dict(km=auto + fk, tee=auto + fk, auto_km=auto, praami_km=fk, praami_min=fm, tasu=fee,
                    vedu=auto * veokulu + fee, praamid=list(fr), min=tm / 60 + sisse / 30 * 60, teedevork=True)


class Praamid:
    """Saaremaa+Muhu (SM), Hiiumaa (HI), Vormsi (VO), mandri (MA); praamiliinid andmebaasist."""
    NIMI = {"MA": "mandril", "SM": "Saaremaal/Muhus", "HI": "Hiiumaal", "VO": "Vormsil"}

    def __init__(self, db):
        try:
            self.z = {k: json.loads(g) for k, g in db.execute("SELECT kood, geojson FROM tsoon")}
            self.f = [dict(zip(("id", "nimi", "za", "pa", "lata", "lona", "zb", "pb", "latb", "lonb", "km", "min", "pilet"), r))
                      for r in db.execute("SELECT id,nimi,tsoon_a,sadam_a,lat_a,lon_a,tsoon_b,sadam_b,lat_b,lon_b,km,minutid,pilet_eur_km_ga FROM praamiliin")]
        except sqlite3.Error:
            self.z, self.f = {}, []
        self.vork = None
        if os.path.exists(Teedevork.FAIL):
            try:
                self.vork = Teedevork(self.f)
            except Exception as e:  # noqa: BLE001
                print(f"(Teedevõrku ei saanud laadida: {e}; kasutan linnulendu × tegurit)")

    def tsoon(self, lat, lon):
        for k in ("SM", "HI", "VO"):
            if k in self.z and _in_poly(self.z[k], lon, lat):
                return k
        if "MA" in self.z and _in_poly(self.z["MA"], lon, lat) or not self.z:
            return "MA"
        return min(self.z, key=lambda k: _min_d(self.z[k], lon, lat))

    def teekond(self, a, za, b, zb, tegur, veokulu, koorem):
        """Teedevõrgu olemasolul kaugus mööda teid (tegur = sissesõidu tegur), muidu linnulend × tegur läbi sadamate."""
        if self.vork:
            r = self.vork.teekond(a, b, tegur, veokulu, koorem)
            if r:
                return r
        return self._teekond_linnulend(a, za, b, zb, tegur, veokulu, koorem)

    def _teekond_linnulend(self, a, za, b, zb, tegur, veokulu, koorem):
        """Tagastab dict: km (linnulend + praam), tee (hinnanguline tee km k.a praam), auto_km, praami_km,
        praami_min, tasu (€/t), vedu (€/t), praamid (nimed materjali liikumise suunas)."""
        air = hav(a[0], a[1], b[0], b[1])
        tava = dict(km=air, tee=air * tegur, auto_km=air * tegur, praami_km=0, praami_min=0, tasu=0.0,
                    vedu=air * tegur * veokulu, praamid=[])
        if za == zb or not self.f:
            return tava
        parim = None

        def kaik(z, kasut, tee):
            nonlocal parim
            if z == zb:
                land, cur = 0.0, a
                for f, frm in tee:
                    p1, p2 = ((f["lata"], f["lona"]), (f["latb"], f["lonb"])) if frm == f["za"] else ((f["latb"], f["lonb"]), (f["lata"], f["lona"]))
                    land += hav(cur[0], cur[1], p1[0], p1[1]); cur = p2
                land += hav(cur[0], cur[1], b[0], b[1])
                fkm = sum(f["km"] for f, _ in tee); fmin = sum(f["min"] for f, _ in tee)
                tasu = sum(f["pilet"] for f, _ in tee) / 1.24 * 2 / koorem
                vedu = land * tegur * veokulu + tasu
                voti = vedu + veokulu * 0.8 * (fmin + 30 * len(tee))
                if parim is None or voti < parim.get("_v", parim["vedu"]):
                    nimed = ["–".join(reversed(f["nimi"].split("–"))) if frm == f["za"] else f["nimi"] for f, frm in tee]
                    parim = dict(km=land + fkm, tee=land * tegur + fkm, auto_km=land * tegur, praami_km=fkm,
                                 praami_min=fmin, tasu=tasu, vedu=vedu, praamid=nimed, _v=voti)
                return
            if len(tee) >= 3:
                return
            for f in self.f:
                if f["id"] in kasut:
                    continue
                nz = f["zb"] if f["za"] == z else f["za"] if f["zb"] == z else None
                if nz:
                    kaik(nz, kasut | {f["id"]}, tee + [(f, z)])

        kaik(za, frozenset(), [])
        return parim or tava


VANA_KUUD = 12


def hinna_vanus(kp):
    """Hinnakirja vanus kuudes (None, kui kuupäeva pole). kp: 'AAAA-KK' või 'AAAA-KK-PP'."""
    m = re.match(r"(\d{4})-(\d{2})", kp or "")
    if not m:
        return None
    t = datetime.date.today()
    return (t.year - int(m.group(1))) * 12 + t.month - int(m.group(2))


def vana_hind(kp):
    v = hinna_vanus(kp)
    return v is not None and v >= VANA_KUUD


# ---------- maavaravarud (tabel varu, imporditud: python varud/import_varud.py) ----------
VARU_KLASS = {"Täiteliiv / looduslik liiv": ["liiv"], "Ehitusliiv / sõelutud liiv": ["liiv"], "Looduslik kruus / kruusliiv": ["kruus", "liiv"],
              "Sõelutud kruus": ["kruus"], "Purustatud kruus": ["kruus"], "Kruuskillustik": ["kruus"], "Paekillustik / lubjakivi": ["lubjakivi", "dolokivi"],
              "Sõelmed": ["kruus", "lubjakivi", "dolokivi"], "Muld / pinnas": [], "Kivid / veeris / muu": ["kruus", "lubjakivi", "dolokivi"]}
TIHEDUS = {"liiv": 1.7, "kruus": 1.9, "lubjakivi": 2.5, "dolokivi": 2.5, "savi": 1.9, "turvas": 1.0, "muu": 2.0}


def _vklass(k):
    for x in ("liiv", "kruus", "lubjakivi", "dolokivi", "savi", "turvas"):
        if x in k:
            return x
    return "muu"


def tuh(x):
    """arv tühikuga tuhandete eraldajaga, nt 12 345"""
    return f"{x:,.0f}".replace(",", " ")


def varu(db, kid, tootegrupp=None):
    """Karjääri maavaravaru tonnides antud tootegrupi materjalile: kaevandatav jääkvaru, 5 a keskmine kaevandamine,
    vaba aastamaht (loa aastamäär − 5 a keskmine; None, kui aastamäär puudub). None, kui andmeid pole."""
    try:
        R = db.execute("SELECT kasutusala, uhik, kaevandatav, kaevandatav_max, kaevandatud_5a_keskm, max_aastamaar, keskm_aastamaar, "
                       "aastamaar_tase FROM varu WHERE karjaar_id=?", (kid,)).fetchall()
    except sqlite3.OperationalError:
        return None
    kl = VARU_KLASS.get(tootegrupp) if tootegrupp else None
    if kl is not None and not kl:
        return None
    E = [r for r in R if kl is None or _vklass(r[0]) in kl]
    if not E:
        return None
    t = lambda r, x: x * 1000 * (1.0 if r[1] == "tuh.t" else TIHEDUS[_vklass(r[0])])
    cap = lambda r: r[5] or r[6] or 0
    kj = sum(t(r, min(r[2], r[3]) if r[3] > 0 else r[2]) for r in E)
    m5 = sum(t(r, r[4]) for r in E)
    vaba, piir, me = 0.0, True, None
    for r in E:
        if r[7] == "mäeeraldis":
            me = me or r
        elif cap(r) > 0:
            vaba += t(r, max(0.0, cap(r) - r[4]))
        else:
            piir = False
    if me:  # mäeeraldise aastamäär kehtib kõigile kasutusaladele kokku
        if cap(me) > 0:
            vaba += t(me, max(0.0, cap(me) - sum(r[4] for r in R if r[7] == "mäeeraldis")))
        else:
            piir = False
    return {"kaevandatav": kj, "keskmine": m5, "vaba": vaba if piir else None}


def norm_fr(f):
    return (f or "").replace("31,5", "32").replace("/64", "/63").replace("/65", "/63")


def vali(nimekiri, kysimus, tyhi_lubatud=False):
    for i, v in enumerate(nimekiri, 1):
        print(f"  {i}. {v}")
    while True:
        v = input(kysimus).strip()
        if not v and tyhi_lubatud:
            return ""
        if v.isdigit() and 1 <= int(v) <= len(nimekiri):
            return nimekiri[int(v) - 1]
        if v in nimekiri:
            return v
        print("Ei leidnud, proovi uuesti.")


def loe_koordinaadid(s):
    s = s.strip()
    if re.fullmatch(r"-?\d+,\d+\s+-?\d+,\d+", s):
        s = s.replace(",", ".")
    nums = re.findall(r"-?\d+(?:\.\d+)?", s)
    if len(nums) < 2:
        return None
    lat, lon = float(nums[0]), float(nums[1])
    if lat < lon:
        lat, lon = lon, lat
    return (lat, lon) if 56.9 < lat < 59.95 and 21.4 < lon < 28.4 else None


def kysi_arv(kysimus, vaikimisi):
    v = input(f"{kysimus} [{vaikimisi}]: ").strip().replace(",", ".")
    try:
        return float(v) if v else vaikimisi
    except ValueError:
        return vaikimisi


def otsi(db, pr, toode, fr, lat, lon, la_max=None, pesu=None, veokulu=0.20, koorem=25.0, ilma_lati=False, karjaarid=None):
    """Kõik sobivad karjäärid ühele objektile (ilma Google'ita). Tagastab (read, paringul, la_teadmata, tsoon);
    iga rida: [kokku €/t, km, hind, vedu, nimi, toode, müüja, lat, lon, allikas, tee km, minutid, hinnanguline, teekond].
    karjaarid: lubatud karjääride id-d (ettevotted.vali), None = kõik."""
    today = datetime.date.today().isoformat()
    tz = pr.tsoon(lat, lon)
    rows = db.execute("""SELECT k.nimi, k.lat, k.lon, t.toode, t.fraktsioon, t.hind_eur_t, t.operaator, t.allikas,
                                t.la_klass, t.pesu, COALESCE(k.tsoon, 'MA'), t.hind_kuupaev, k.id
                         FROM toode t JOIN karjaar k ON k.id = t.karjaar_id
                         WHERE t.tootegrupp = ? AND coalesce(k.luba_kuni,'9999-12-31') >= ? AND (? = 0 OR k.riik = 'EE')""", (toode, today, 1 if ilma_lati else 0)).fetchall()
    parim = {}
    paringul = {}
    la_teadmata = set()
    for nimi, qlat, qlon, t, f, hind, op, src, la, pe, qz, kp, kid in rows:
        if karjaarid is not None and kid not in karjaarid:
            continue
        if fr and norm_fr(f) != fr and not (not f and hind is None):
            continue
        if la_max is not None:
            m = re.search(r"(\d+)\D*$", la or "")
            if not m:
                la_teadmata.add(nimi)
                continue
            if int(m.group(1)) > la_max:
                continue
        if pesu and pe != pesu:
            continue
        if la:
            t = f"{t} [{la}]"
        if pe:
            t = f"{t} [{pe}]"
        if hind is not None and vana_hind(kp):
            t = f"{t} [! hinnakiri {kp}, {hinna_vanus(kp)} kuud vana]"
        rt = pr.teekond((lat, lon), tz, (qlat, qlon), qz, TEGUR, veokulu, koorem)
        km = rt["km"]
        if hind is None:
            paringul[nimi] = (km, op)
            continue
        vedu = rt["vedu"]
        rida = [hind + vedu, km, hind, vedu, nimi, t, op, qlat, qlon, src, rt["tee"], rt.get("min"), not rt.get("teedevork"), rt]
        if nimi not in parim or rida[0] < parim[nimi][0]:
            parim[nimi] = rida
    return list(parim.values()), paringul, la_teadmata, tz


def main():
    p = argparse.ArgumentParser(description="Leia odavaim või lähim karjäär")
    p.add_argument("toode", nargs="?")
    p.add_argument("fraktsioon", nargs="?")
    p.add_argument("lat", nargs="?", type=float)
    p.add_argument("lon", nargs="?", type=float)
    p.add_argument("--kogus", type=float)
    p.add_argument("--veokulu", type=float, help="€/t·km, vaikimisi 0.20")
    p.add_argument("--lahim", action="store_true", help="järjesta kauguse, mitte koguhinna järgi")
    p.add_argument("--top", type=int, default=10)
    p.add_argument("--koorem", type=float, default=25.0, help="veoki koorem t (praamipileti jagamiseks), vaikimisi 25")
    p.add_argument("--la", type=int, help="maksimaalne LA-klass (nt 30); jätab välja teadmata LA-ga tooted")
    p.add_argument("--pesu", choices=["pestud", "pesemata"], help="liiva pesemine")
    p.add_argument("--kandidaate", type=int, default=20, help=argparse.SUPPRESS)
    p.add_argument("--ilma-google", action="store_true", help=argparse.SUPPRESS)
    p.add_argument("--ilma-lati", action="store_true", help="jäta välja Läti karjäärid (kuni 50 km piirist)")
    p.add_argument("--ettevote", action="append", metavar="NIMI",
                   help="ainult selle ettevõtte karjäärid (nimi või osa nimest, nt TREV-2; mitme jaoks korda või eralda komaga)")
    a = p.parse_args()

    if not os.path.exists(DB):
        raise SystemExit(f"Andmebaasi ei leitud: {DB}\nPane karjaarid.db samasse kausta kui see fail.")
    db = sqlite3.connect(DB)
    try:
        karjaarid = ettevotted.vali(db, a.ettevote)
    except ValueError as e:
        raise SystemExit(str(e))
    interaktiivne = a.toode is None
    voti = None if a.ilma_google else loe_voti(interaktiivne)

    while True:
        grupid = [r[0] for r in db.execute("SELECT DISTINCT tootegrupp FROM toode ORDER BY tootegrupp")]
        if a.toode:
            toode = a.toode
        else:
            print("\nTooted:")
            toode = vali(grupid, "Vali toode (number või nimi): ")
        fr_list = sorted({norm_fr(r[0]) for r in db.execute(
            "SELECT fraktsioon FROM toode WHERE tootegrupp=? AND fraktsioon<>''", (toode,))},
            key=lambda f: [float(x.replace(",", ".")) for x in f.split("/")])
        if a.fraktsioon is not None:
            fr = "" if a.fraktsioon in ("-", "kõik") else norm_fr(a.fraktsioon)
        elif fr_list:
            print("\nFraktsioonid:")
            fr = vali(fr_list, "Vali fraktsioon (Enter = kõik): ", tyhi_lubatud=True)
        else:
            fr = ""
        if a.lat is not None and a.lon is not None:
            lat, lon = a.lat, a.lon
        else:
            while True:
                k = loe_koordinaadid(input("Objekti koordinaadid (laius, pikkus), nt 59.18, 25.17: "))
                if k:
                    lat, lon = k
                    break
                print("Ei saanud aru või asukoht on Eestist ja Läti piirialast väljas.")
        purustatud = toode in ("Paekillustik / lubjakivi", "Kruuskillustik", "Purustatud kruus", "Sõelmed")
        liivane = toode in ("Täiteliiv / looduslik liiv", "Ehitusliiv / sõelutud liiv", "Sõelmed")
        la_max = a.la
        if la_max is None and interaktiivne and purustatud:
            v = input("Maksimaalne LA-klass (nt 30, Enter = kõik): ").strip()
            la_max = int(v) if v.isdigit() else None
        pesu = a.pesu
        if pesu is None and interaktiivne and liivane:
            v = input("Pesemine (pestud / pesemata, Enter = kõik): ").strip().lower()
            pesu = v if v in ("pestud", "pesemata") else None
        kogus = a.kogus if a.kogus is not None else (kysi_arv("Kogus (t)", 500) if interaktiivne else 0)
        veokulu = a.veokulu if a.veokulu is not None else (kysi_arv("Veokulu €/t·km", 0.20) if interaktiivne else 0.20)
        tegur = TEGUR

        pr = Praamid(db)
        rows_, paringul, la_teadmata, tz = otsi(db, pr, toode, fr, lat, lon, la_max, pesu, veokulu, a.koorem, a.ilma_lati, karjaarid)
        parim = {r[4]: r for r in rows_}
        # kandidaadid hinnangu järgi; Google täpsustab nende teekonna
        kand = sorted(parim.values(), key=(lambda r: r[1]) if a.lahim else (lambda r: r[0]))
        google_viga = None
        if voti and kand:
            valik = kand[: max(a.kandidaate, a.top)]
            try:
                tk = google_teekonnad(db, voti, lat, lon, [(r[7], r[8]) for r in valik])
                for r in valik:
                    v = tk.get((r[7], r[8]))
                    if v:
                        r[10], r[11], r[12] = v[0], v[1], False
                        r[3] = max(0.0, v[0] - r[13]["praami_km"]) * veokulu + r[13]["tasu"]
                        r[0] = r[2] + r[3]
                kand = valik  # järjestame ainult täpsustatud kandidaate
            except RuntimeError as e:
                google_viga = str(e)
        tulem = sorted(kand, key=(lambda r: r[10]) if a.lahim else (lambda r: r[0]))[: a.top]

        filt = (f" | LA ≤ {la_max}" if la_max else "") + (f" | {pesu}" if pesu else "") + (f" | ainult: {', '.join(a.ettevote)}" if a.ettevote else "")
        print(f"\n{toode}{' fr ' + fr if fr else ''}{filt} | veokulu {veokulu} €/t·km")
        if la_max and la_teadmata:
            print(f"(LA-filter jättis välja {len(la_teadmata)} karjääri, mille LA-klass pole avalikult teada)")
        if google_viga:
            print(f"(Teekonnad on hinnangulised: {google_viga})")
        elif voti:
            print(f"(Tee km ja aeg: Google Routes API, {min(len(parim), max(a.kandidaate, a.top))} lähimat kandidaati)")
        else:
            print("(Tee km ja aeg: mööda teid; karjääri sissesõit hinnanguline.)" if pr.vork
                  else "(Tee km on hinnang: linnulend × 1,3. Täpse teekonna jaoks lisa teedevork.bin.gz.)")
        if not tulem:
            print("Hinnaga karjääri ei leitud.")
        else:
            print(f"{'kokku €/t':>9} {'tee km':>7} {'aeg':>6} {'hind':>6} {'vedu':>6}  {'Karjäär':<34} Toode")
            for tot, km, hind, vedu, nimi, t, op, qlat, qlon, src, tee, minutid, hinnang, rt in tulem:
                kmtxt = f"~{tee:.0f}" if hinnang else f"{tee:.1f}"
                if rt["praamid"]:
                    t = f"{t}  [praam: {' + '.join(rt['praamid'])}, pilet {rt['tasu']:.2f} €/t]"
                aeg = f"{minutid:.0f} min" if minutid is not None else "–"
                print(f"{tot:9.2f} {kmtxt:>7} {aeg:>6} {hind:6.2f} {vedu:6.2f}  {nimi[:34]:<34} {t}")
            b = tulem[0]
            print(f"\n{'Lähim' if a.lahim else 'Odavaim'}: {b[4]} ({b[6]}), {b[0]:.2f} €/t koos veoga", end="")
            print(f", {kogus:.0f} t ≈ {kogus * b[0]:,.0f} € ilma KM-ta" if kogus else "")
            print(f"Allikas: {b[9]}")
            kid = db.execute("SELECT id FROM karjaar WHERE nimi=?", (b[4],)).fetchone()
            v = varu(db, kid[0], toode) if kid else None
            if v:
                print(f"Maavaravaru (maavarade register): kaevandatav ~{tuh(v['kaevandatav'])} t"
                      + (f", vaba aastamaht ~{tuh(v['vaba'])} t/a" if v["vaba"] is not None else "")
                      + (f", viimase 5 a keskmine kaevandamine ~{tuh(v['keskmine'])} t/a" if v["keskmine"] else ""))
                if kogus and kogus > v["kaevandatav"]:
                    print("NB! Kogus on suurem kui registri järgi kaevandatav jääkvaru (varu maa sees, mitte laoseis) – küsi müüjalt saadavust.")
                elif kogus and v["vaba"] is not None and kogus > v["vaba"]:
                    print("NB! Kogus on suurem kui ühe aasta vaba maht (loa aastamäär − 5 a keskmine kaevandamine) – tarne võib venida üle aasta.")
            if "[! hinnakiri" in b[5]:
                print("NB! Selle karjääri hinnakiri on üle 12 kuu vana – küsi müüjalt kehtiv hind (parandamiseks: python muuda_hind.py).")
            if b[13]["praamid"]:
                print(f"Praam: {' + '.join(b[13]['praamid'])} (~{b[13]['praami_min']} min). Karjäär on {Praamid.NIMI.get(db.execute("SELECT COALESCE(tsoon, 'MA') FROM karjaar WHERE nimi=?", (b[4],)).fetchone()[0], '')}, objekt {Praamid.NIMI[tz]}. "
                      f"Vedu sisaldab praamipileteid {b[13]['tasu']:.2f} €/t (veok + haagis + juht, edasi-tagasi, koorem {a.koorem:.0f} t, ilma KM-ta).")
            print(f"Teekond: https://www.google.com/maps/dir/?api=1&origin={lat},{lon}&destination={b[7]},{b[8]}")
        if paringul:
            lahimad = sorted(paringul.items(), key=lambda x: x[1][0])[:5]
            print("\nToode olemas, hind päringul: " + "; ".join(f"{n} ({km:.0f} km, {op})" for n, (km, op) in lahimad))

        if not interaktiivne:
            break
        a.lat = a.lon = None
        a.la = a.pesu = None
        if input("\nUus otsing? (j/e): ").strip().lower() not in ("j", "jah", "y"):
            break


if __name__ == "__main__":
    main()
