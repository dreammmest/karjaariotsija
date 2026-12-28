"""Andmebaasist (karjaarid.db) veebilehe andmed: DATA (tootegrupid, karjäärid, tooted, praamid) ja VARU (maavaravarud)."""
import json, os, sqlite3, sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import ettevotted  # noqa: E402

GRUPID = ["Täiteliiv / looduslik liiv", "Ehitusliiv / sõelutud liiv", "Looduslik kruus / kruusliiv", "Sõelutud kruus",
          "Purustatud kruus", "Kruuskillustik", "Paekillustik / lubjakivi", "Sõelmed", "Muld / pinnas", "Kivid / veeris / muu"]


class Loend:
    """Korduvad tekstid (allikad, märkused, müüjad) indeksite kaudu, et fail jääks väiksem."""
    def __init__(self, algus=()):
        self.v, self.i = [], {}
        for x in algus:
            self(x)
    def __call__(self, x):
        x = x or ""
        if x not in self.i:
            self.i[x] = len(self.v); self.v.append(x)
        return self.i[x]


def data(db):
    c = sqlite3.connect(db)
    S, N, O = Loend(), Loend(["projekt", ""]), Loend()
    mat = {}
    for kid, m in c.execute("SELECT km.karjaar_id, m.nimi FROM karjaar_materjal km JOIN materjal m ON m.id=km.materjal_id ORDER BY km.karjaar_id, m.id"):
        mat.setdefault(kid, []).append(m)
    P = {}
    for r in c.execute("""SELECT id, karjaar_id, operaator, tootegrupp, toode, fraktsioon, hind_eur_t, hind_kuupaev, allikas, markus,
                                 la_klass, la_allikas, pesu, pesu_allikas, kontrollitud FROM toode
                          ORDER BY karjaar_id, hind_eur_t IS NULL, hind_eur_t, id"""):
        (tid, kid, op, grp, t, fr, hind, kp, src, mrk, la, las, pe, pes, k) = r
        P.setdefault(kid, []).append([GRUPID.index(grp), t, fr or "", hind, kp or "", S(src), N(mrk), O(op), la or "", N(las),
                                      pe or "", N(pes), tid, k or ""])
    Q = []
    for r in c.execute("SELECT id, nimi, liik, lat, lon, loa_number, kaevandaja, luba_kuni, pindala_ha, riik, piirist_km, tsoon, markus FROM karjaar ORDER BY id"):
        kid = r[0]
        Q.append([kid, r[1], r[2], mat.get(kid, []), r[3], r[4], r[5], r[6], r[7], r[8], P.get(kid, []), r[9] or "EE", r[10], r[11] or "MA"] + ([r[12]] if r[12] else []))
    F = [list(r) for r in c.execute("SELECT id, nimi, tsoon_a, sadam_a, lat_a, lon_a, tsoon_b, sadam_b, lat_b, lon_b, km, minutid, "
                                    "pilet_eur_km_ga, pileti_koosseis, allikas FROM praamiliin ORDER BY rowid")]
    # ettevõtted: [tunnus, nimi, karjääride id-d]
    E = [[t, x["nimi"], sorted(x["id"])] for t, x in sorted(ettevotted.loend(c).items())]
    return {"G": GRUPID, "S": S.v, "N": N.v, "O": O.v, "Q": Q, "F": F, "E": E}


def varu(db):
    c = sqlite3.connect(db)
    V, seis = {}, ""
    try:
        rows = c.execute("""SELECT karjaar_id, kasutusala, uhik, jaakvaru, kaevandatav, kaevandatud_5a_keskm, kaevandatud_jooksev,
                                   max_aastamaar, keskm_aastamaar, ammendumise_aasta, kaevandatav_max, aastamaar_tase, seis
                            FROM varu WHERE karjaar_id IS NOT NULL ORDER BY karjaar_id, kaevandatav DESC""").fetchall()
    except sqlite3.OperationalError:
        return {}, ""
    for r in rows:
        V.setdefault(str(r[0]), []).append([r[1], r[2]] + [round(x or 0, 2) for x in r[3:9]] + [r[9] or 0, round(r[10] or 0, 2),
                                            1 if r[11] == "mäeeraldis" else 0])
        seis = max(seis, r[12] or "")
    if seis:
        y, m, d = seis.split("-"); seis = f"{d}.{m}.{y}"
    return V, seis


if __name__ == "__main__":
    import sys
    d = data(sys.argv[1] if len(sys.argv) > 1 else "karjaarid.db")
    print({k: len(v) for k, v in d.items()})
