"""Hindade haldamine andmebaasis karjaarid.db (ilma SQL-ita).

PyCharmis: vajuta Run ja vali menüüst. Käsurealt:
    python muuda_hind.py                       interaktiivne: otsi karjäär, muuda või lisa hind
    python muuda_hind.py --vanad               üle 12 kuu vanad ja kuupäevata hinnakirjad müüjate kaupa
    python muuda_hind.py --impordi hinnamuudatused.json    veebitööriistast eksporditud muudatused andmebaasi
    python muuda_hind.py --ajalugu             tehtud muudatuste logi
    python muuda_hind.py --uuenda-html         kirjuta andmebaasi seis faili karjaariotsija_google.html

Iga muudatus logitakse tabelisse hinnamuudatus; hinna kuupäevaks saab tänane päev.
Pärast muutmist käivita --uuenda-html, et ka veebitööriist (karjaariotsija_google.html) kasutaks uusi hindu.
"""
import argparse
import datetime
import json
import os
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from leia_karjaar import DB, hinna_vanus, vana_hind  # noqa: E402

GRUPID = ["Täiteliiv / looduslik liiv", "Ehitusliiv / sõelutud liiv", "Looduslik kruus / kruusliiv", "Sõelutud kruus",
          "Purustatud kruus", "Kruuskillustik", "Paekillustik / lubjakivi", "Sõelmed", "Muld / pinnas", "Kivid / veeris / muu"]
HTML = os.path.join(HERE, "karjaariotsija_google.html")
TANA = datetime.date.today().isoformat()


def arv(s):
    try:
        v = float(str(s).strip().replace(",", ".").replace("€", ""))
        return v if 0 < v < 1000 else None
    except ValueError:
        return None


def valmista(db):
    cols = [r[1] for r in db.execute("pragma table_info(toode)")]
    if "kontrollitud" not in cols:
        db.execute("alter table toode add column kontrollitud text")
    db.execute("""create table if not exists hinnamuudatus(id integer primary key autoincrement, toode_id integer, aeg text,
                  vana_hind real, uus_hind real, vana_kuupaev text, markus text)""")


def muuda(db, tid, uus, markus="", kuupaev=None):
    r = db.execute("select hind_eur_t, hind_kuupaev from toode where id=?", (tid,)).fetchone()
    if not r:
        return False
    db.execute("insert into hinnamuudatus(toode_id, aeg, vana_hind, uus_hind, vana_kuupaev, markus) values(?,?,?,?,?,?)",
               (tid, datetime.datetime.now().isoformat(timespec="seconds"), r[0], uus, r[1], markus))
    db.execute("update toode set hind_eur_t=?, hind_kuupaev=?, kontrollitud=? where id=?", (uus, kuupaev or TANA, TANA, tid))
    return True


def naita_tooted(db, kid):
    rows = db.execute("select id, toode, fraktsioon, hind_eur_t, hind_kuupaev, operaator from toode where karjaar_id=? order by tootegrupp, toode", (kid,)).fetchall()
    for tid, t, f, h, kp, op in rows:
        vanus = hinna_vanus(kp)
        mark = f"  [! {vanus} kuud vana]" if vana_hind(kp) else ""
        print(f"  {tid:>5}  {(t or '')[:44]:<44} {('%.2f' % h) if h is not None else 'päringul':>9} €/t  {kp or 'kuupäevata':<10} {op or ''}{mark}")
    return {r[0] for r in rows}


def interaktiivne(db):
    while True:
        q = input("\nKarjääri nimi või selle osa (Enter = lõpeta): ").strip()
        if not q:
            break
        leitud = db.execute("select id, nimi, kaevandaja from karjaar where nimi like ? order by nimi limit 25", (f"%{q}%",)).fetchall()
        if not leitud:
            print("  Ei leidnud.")
            continue
        for i, (kid, nimi, kaev) in enumerate(leitud, 1):
            n = db.execute("select count(*), count(hind_eur_t) from toode where karjaar_id=?", (kid,)).fetchone()
            print(f"  {i:>2}) {nimi}  ({kaev or '–'}; tooteid {n[0]}, hinnaga {n[1]})")
        v = input("Vali number [1]: ").strip() or "1"
        if not v.isdigit() or not 1 <= int(v) <= len(leitud):
            continue
        kid, nimi, kaev = leitud[int(v) - 1]
        while True:
            print(f"\n{nimi}:")
            ids = naita_tooted(db, kid)
            v = input("Toote ID hinna muutmiseks, 'l' = lisa uus toode, Enter = tagasi: ").strip().lower()
            if not v:
                break
            if v == "l":
                for i, g in enumerate(GRUPID, 1):
                    print(f"   {i}) {g}")
                g = input("  Tootegrupp (number): ").strip()
                if not g.isdigit() or not 1 <= int(g) <= len(GRUPID):
                    continue
                t = input("  Toote nimi (nt Killustik fr 0/32): ").strip()
                f = input("  Fraktsioon (nt 0/32, võib jääda tühjaks): ").strip()
                h = arv(input("  Hind €/t ilma KM-ta: "))
                if not t or h is None:
                    print("  Jäi lisamata (nimi või hind puudu).")
                    continue
                op = input(f"  Müüja [{kaev or ''}]: ").strip() or (kaev or "")
                src = input("  Allikas (nt hinnapakkumine 13.11.2026 või URL): ").strip() or "käsitsi lisatud"
                cur = db.execute("""insert into toode(karjaar_id, operaator, allika_karjaar, tootegrupp, toode, fraktsioon, hind_eur_t,
                                    hind_kuupaev, allikas, markus, kontrollitud) values(?,?,?,?,?,?,?,?,?,?,?)""",
                                 (kid, op, nimi, GRUPID[int(g) - 1], t, f, h, TANA, src, "Käsitsi lisatud", TANA))
                db.execute("insert into hinnamuudatus(toode_id, aeg, vana_hind, uus_hind, vana_kuupaev, markus) values(?,?,?,?,?,?)",
                           (cur.lastrowid, datetime.datetime.now().isoformat(timespec="seconds"), None, h, None, "uus toode: " + src))
                db.commit()
                print("  Lisatud.")
            elif v.isdigit() and int(v) in ids:
                h = arv(input("  Uus hind €/t ilma KM-ta: "))
                if h is None:
                    print("  Hind jäi muutmata.")
                    continue
                m = input("  Märkus (nt hinnakiri 01.11.2026, võib jääda tühjaks): ").strip()
                muuda(db, int(v), h, m)
                db.commit()
                print("  Muudetud.")


def vanad(db):
    rows = db.execute("""select t.operaator, t.allikas, t.hind_kuupaev, count(*), count(distinct t.karjaar_id)
                         from toode t where t.hind_eur_t is not null group by 1,2,3 order by 3, 1""").fetchall()
    print(f"Üle 12 kuu vanad hinnakirjad (tänane kuupäev {TANA}):")
    n = 0
    for op, src, kp, c, k in rows:
        if vana_hind(kp):
            n += c
            print(f"  {kp:<10} {hinna_vanus(kp):>3} kuud  {op:<34} {c:>3} toodet, {k} karjääri  {src.split(' ')[0]}")
    print(f"Kokku {n} toodet.\n\nKuupäevata hinnakirjad (viimati kontrollitud):")
    for op, src, k, c in db.execute("""select operaator, allikas, max(kontrollitud), count(*) from toode
                                       where hind_eur_t is not null and coalesce(hind_kuupaev,'')='' group by 1,2 order by 1"""):
        print(f"  {k or '–':<10} {op:<34} {c:>3} toodet  {src.split(' ')[0]}")


def impordi(db, fail):
    data = json.load(open(fail, encoding="utf-8-sig"))
    ok = 0
    for d in data:
        tid, uus = d.get("toode_id"), d.get("uus_hind")
        if tid is None and d.get("uus_toode"):
            # veebitööriistas lisatud oma toode karjäärile, mille hinnakirjas seda toodet polnud
            k = db.execute("select nimi, kaevandaja from karjaar where id=?", (d.get("karjaar_id"),)).fetchone()
            if not k or uus is None or not d.get("tootegrupp"):
                print(f"  ! uus toode ({d.get('karjaar')}: {d.get('toode')}) – karjääri ei leitud, jäi vahele")
                continue
            kp = d.get("kuupaev") or TANA
            cur = db.execute("""insert into toode(karjaar_id, operaator, allika_karjaar, tootegrupp, toode, fraktsioon, hind_eur_t, hind_kuupaev,
                                allikas, markus, la_klass, la_allikas, pesu, pesu_allikas, kontrollitud) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                             (d["karjaar_id"], k[1], k[0], d["tootegrupp"], d.get("toode"), d.get("fraktsioon") or "", float(uus), kp,
                              "oma hind (veebitööriist)", "hind sisestatud käsitsi", d.get("la_klass") or None,
                              "oma sisestus" if d.get("la_klass") else None, d.get("pesu") or None,
                              "oma sisestus" if d.get("pesu") else None, TANA))
            db.execute("insert into hinnamuudatus(toode_id, aeg, vana_hind, uus_hind, vana_kuupaev, markus) values(?,?,?,?,?,?)",
                       (cur.lastrowid, datetime.datetime.now().isoformat(timespec="seconds"), None, float(uus), None, "uus toode veebitööriistast"))
            print(f"  {k[0]}: uus toode {d.get('toode')}  -> {uus} €/t")
            ok += 1
            continue
        r = db.execute("select t.toode, k.nimi, t.hind_eur_t from toode t join karjaar k on k.id=t.karjaar_id where t.id=?", (tid,)).fetchone()
        if not r or uus is None:
            print(f"  ! toode {tid} ({d.get('karjaar')}: {d.get('toode')}) – ei leitud, jäi vahele")
            continue
        if r[0] != d.get("toode"):
            print(f"  ! toode {tid}: nimi ei klapi ({r[0]} ≠ {d.get('toode')}) – jäi vahele")
            continue
        muuda(db, tid, float(uus), "import veebitööriistast", d.get("kuupaev"))
        print(f"  {r[1]}: {r[0]}  {r[2] if r[2] is not None else 'päringul'} -> {uus} €/t")
        ok += 1
    db.commit()
    print(f"Imporditud {ok}/{len(data)} muudatust.")


def ajalugu(db):
    for aeg, nimi, t, vana, uus, m in db.execute("""select h.aeg, k.nimi, t.toode, h.vana_hind, h.uus_hind, h.markus from hinnamuudatus h
                                                    join toode t on t.id=h.toode_id join karjaar k on k.id=t.karjaar_id order by h.aeg"""):
        print(f"{aeg}  {nimi[:30]:<30} {t[:36]:<36} {('%.2f' % vana) if vana is not None else '–':>7} -> {uus:.2f}  {m or ''}")


def uuenda_html(db, tee=HTML):
    """Asendab HTML-failis andmeploki (const DATA=...) andmebaasi praeguse seisuga."""
    if not os.path.exists(tee):
        sys.exit(f"Faili ei leitud: {tee}")
    src, notes, ops = [], [], []

    def ix(L, v):
        if v not in L:
            L.append(v)
        return L.index(v)
    prod = {}
    for tid, kontr, kid, g, t, f, p, d, u, n, op, la, las, pe, pes in db.execute(
            """select id,kontrollitud,karjaar_id,tootegrupp,toode,fraktsioon,hind_eur_t,hind_kuupaev,allikas,markus,operaator,
               la_klass,la_allikas,pesu,pesu_allikas from toode order by hind_eur_t"""):
        prod.setdefault(kid, []).append([GRUPID.index(g), t, f, p, d or "", ix(src, u), ix(notes, n or ""), ix(ops, op), la or "",
                                         ix(notes, las or ""), pe or "", ix(notes, pes or ""), tid, kontr or ""])
    Q = []
    for r in db.execute("select id,nimi,liik,lat,lon,loa_number,kaevandaja,luba_kuni,pindala_ha,riik,piirist_km,tsoon from karjaar").fetchall():
        mats = [m for (m,) in db.execute("select m.nimi from karjaar_materjal km join materjal m on m.id=km.materjal_id where km.karjaar_id=?", (r[0],))]
        Q.append([r[0], r[1], r[2], mats, round(r[3], 5), round(r[4], 5), r[5], r[6] or "", r[7], r[8], prod.get(r[0], []), r[9] or "EE", r[10], r[11] or "MA"])
    F = [list(r) for r in db.execute("""select id,nimi,tsoon_a,sadam_a,lat_a,lon_a,tsoon_b,sadam_b,lat_b,lon_b,km,minutid,pilet_eur_km_ga,
                                        pileti_koosseis,allikas from praamiliin""")]
    data = json.dumps({"G": GRUPID, "S": src, "N": notes, "O": ops, "Q": Q, "F": F}, ensure_ascii=False, separators=(",", ":"))
    html = open(tee, encoding="utf-8").read()
    a, b = html.find("const DATA="), html.find(";\nconst GEO=")
    if a < 0 or b < a:
        sys.exit("HTML-failist ei leitud andmeplokki (const DATA= … const GEO=).")
    open(tee, "w", encoding="utf-8").write(html[:a] + "const DATA=" + data + html[b:])
    print(f"Uuendatud: {tee} ({sum(len(q[10]) for q in Q)} toodet, {len(Q)} karjääri)")


def main():
    p = argparse.ArgumentParser(description="Hindade haldamine andmebaasis")
    p.add_argument("--vanad", action="store_true")
    p.add_argument("--impordi", metavar="FAIL")
    p.add_argument("--ajalugu", action="store_true")
    p.add_argument("--uuenda-html", nargs="?", const=HTML, metavar="HTML")
    a = p.parse_args()
    if not os.path.exists(DB):
        sys.exit(f"Andmebaasi ei leitud: {DB}")
    db = sqlite3.connect(DB)
    valmista(db)
    db.commit()
    if a.vanad:
        vanad(db)
    elif a.impordi:
        impordi(db, a.impordi)
    elif a.ajalugu:
        ajalugu(db)
    elif a.uuenda_html:
        uuenda_html(db, a.uuenda_html)
    elif sys.stdin.isatty():
        v = input("1) Muuda või lisa hind  2) Vanad hinnakirjad  3) Impordi veebitööriista muudatused  4) Ajalugu  5) Uuenda HTML [1]: ").strip() or "1"
        if v == "2":
            vanad(db)
        elif v == "3":
            impordi(db, input("JSON-faili tee [hinnamuudatused.json]: ").strip().strip('"') or os.path.join(HERE, "hinnamuudatused.json"))
        elif v == "4":
            ajalugu(db)
        elif v == "5":
            uuenda_html(db)
        else:
            interaktiivne(db)
    else:
        p.print_help()


if __name__ == "__main__":
    main()
