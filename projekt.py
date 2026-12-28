"""Projekti režiim: tee- või platsiehituse lõigud ja kihid -> kogused ja odavaimad karjäärid.

PyCharmis: vajuta Run. Programm küsib projektifaili (CSV) või laseb lõigud ükshaaval sisestada.
Käsurealt:
    python projekt.py projekt.csv [--veokulu 0.20] [--koorem 25] [--uks-karjaar]
                      [--ilma-lati] [--valja tulemus.csv]
    python projekt.py --naidis           (kirjutab näidisfaili projekt_naidis.csv)

Projektifail (CSV, eraldaja ; ) – üks rida kihi kohta, sama lõigu read järjest:
    lõik;algus;lõpp;pikkus_m;katte_laius_m;eeltäidis;toode;fraktsioon;la;pesu;paksus_cm;laius_m;puistetihedus;tihendustegur
  * algus/lõpp: "58.3800, 26.7200" (lõpp võib puududa, siis on pikkus_m kohustuslik)
  * pikkus_m tühi -> algus–lõpp linnulennult
  * eeltäidis (sõidutee, kergliiklustee, kõnnitee, parkla) ja tühi toode -> tüüpilised kihid katte laiuse järgi
  * toode: tootegrupp või selle osa (nt "paekillustik", "täiteliiv", "purustatud kruus")
  * la: suurim lubatud LA (nt 30), pesu: pestud / pesemata
  * puistetihedus (t/m³) ja tihendustegur tühjad -> tüüpilised väärtused materjali järgi
Kogus t = pikkus × laius × paksus × puistetihedus × tihendustegur.

Andmebaas karjaarid.db ja leia_karjaar.py peavad olema samas kaustas.
Saartele arvutatakse teekond läbi sadamate koos praamipiletiga (nagu leia_karjaar.py).
"""
import argparse
import csv
import datetime
import math
import os
import re
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ettevotted  # noqa: E402
from leia_karjaar import DB, TEGUR, Praamid, tuh, varu, google_teekonnad, hav, hinna_vanus, loe_koordinaadid, loe_voti, norm_fr, vana_hind  # noqa: E402

GRUPID = ["Täiteliiv / looduslik liiv", "Ehitusliiv / sõelutud liiv", "Looduslik kruus / kruusliiv", "Sõelutud kruus",
          "Purustatud kruus", "Kruuskillustik", "Paekillustik / lubjakivi", "Sõelmed", "Muld / pinnas", "Kivid / veeris / muu"]
CRUSH = {4, 5, 6, 7}   # LA-klass on oluline
SANDG = {0, 1, 7}      # pesemine on oluline
# puistetihedus t/m³ ja tihendustegur – tüüpilised eeldused (sama mis veebitööriistas)
DEF = {0: (1.6, 1.15), 1: (1.6, 1.15), 2: (1.8, 1.2), 3: (1.7, 1.2), 4: (1.65, 1.3), 5: (1.55, 1.3),
       6: (1.5, 1.4), 7: (1.6, 1.25), 8: (1.3, 1.15), 9: (1.5, 1.0)}
# eeltäidis: (tootegrupp, fraktsioon, paksus cm, laiendus m); kihi laius = katte laius + laiendus
PRESET = {
    "sõidutee": (6.0, [(6, "0/32", 15, .5), (6, "0/63", 20, 1.0), (0, "", 30, 1.5)]),
    "kergliiklustee": (3.0, [(6, "0/32", 12, .3), (6, "0/63", 15, .5), (0, "", 25, .8)]),
    "kõnnitee": (2.5, [(6, "0/32", 15, .3), (0, "", 20, .6)]),
    "parkla": (10.0, [(6, "0/32", 15, .4), (6, "0/63", 25, .8), (0, "", 30, 1.2)]),
}
VEERUD = ["lõik", "algus", "lõpp", "pikkus_m", "katte_laius_m", "eeltäidis", "toode", "fraktsioon", "la", "pesu",
          "paksus_cm", "laius_m", "puistetihedus", "tihendustegur"]


def arv(s, vaikimisi=None):
    s = str(s or "").strip().replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return vaikimisi


def grupp(s):
    s = (s or "").strip().lower()
    if not s:
        return None
    if s.isdigit() and int(s) < len(GRUPID):
        return int(s)
    for i, g in enumerate(GRUPID):
        if s == g.lower():
            return i
    for i, g in enumerate(GRUPID):
        if s in g.lower():
            return i
    return None


def eeltaidis(s):
    s = (s or "").strip().lower()
    for k in PRESET:
        if s and (k.startswith(s) or s.startswith(k[:5])):
            return k
    return None


def kiht(g, fr="", h=15, w=6.0, la=None, pesu="", rho=None, k=None):
    d = DEF.get(g, (1.6, 1.2))
    return {"g": g, "fr": fr or "", "h": h, "w": w, "la": la, "pesu": pesu or "",
            "rho": rho if rho else d[0], "k": k if k else d[1]}


def mat_nimi(L):
    s = GRUPID[L["g"]] + (" " + L["fr"] if L["fr"] else "")
    if L["g"] in CRUSH and L["la"]:
        s += f" LA≤{L['la']:.0f}"
    if L["g"] in SANDG and L["pesu"]:
        s += " " + L["pesu"]
    return s


def loe_projekt(tee):
    """Tagastab lõikude listi: {nimi, a, b, pikkus, B, kihid:[...]} ja hoiatused."""
    with open(tee, encoding="utf-8-sig", newline="") as f:
        sisu = f.read()
    erald = ";" if sisu.count(";") >= sisu.count("\t") else "\t"
    read = list(csv.reader(sisu.splitlines(), delimiter=erald))
    if not read:
        return [], ["Fail on tühi."]
    pais = [c.strip().lower() for c in read[0]]
    if "lõik" not in pais and "loik" not in pais:
        pais, andmed = VEERUD, read           # päiseta fail: veerud näidisfaili järjekorras
    else:
        pais = ["lõik" if c == "loik" else c for c in pais]
        andmed = read[1:]
    loigud, hoiatus, jarjekord = {}, [], []
    for nr, r in enumerate(andmed, start=2):
        if not any(c.strip() for c in r):
            continue
        d = {pais[i]: (r[i].strip() if i < len(r) else "") for i in range(len(pais))}
        nimi = d.get("lõik") or f"Lõik {len(jarjekord) + 1}"
        if nimi not in loigud:
            loigud[nimi] = {"nimi": nimi, "a": None, "b": None, "pikkus": None, "B": None, "kihid": []}
            jarjekord.append(nimi)
        s = loigud[nimi]
        if d.get("algus"):
            s["a"] = loe_koordinaadid(d["algus"])
            if not s["a"]:
                hoiatus.append(f"Rida {nr}: alguse koordinaadid on vigased ({d['algus']}).")
        if d.get("lõpp"):
            s["b"] = loe_koordinaadid(d["lõpp"])
            if not s["b"]:
                hoiatus.append(f"Rida {nr}: lõpu koordinaadid on vigased ({d['lõpp']}).")
        if arv(d.get("pikkus_m")):
            s["pikkus"] = arv(d["pikkus_m"])
        if arv(d.get("katte_laius_m")):
            s["B"] = arv(d["katte_laius_m"])
        g = grupp(d.get("toode"))
        et = eeltaidis(d.get("eeltäidis") or d.get("eeltaidis"))
        if g is None and et:
            B0, kihid = PRESET[et]
            B = s["B"] or B0
            s["kihid"] += [kiht(gg, fr, h, round(B + e, 2)) for gg, fr, h, e in kihid]
        elif g is not None:
            s["kihid"].append(kiht(g, norm_fr(d.get("fraktsioon")), arv(d.get("paksus_cm"), 15),
                                   arv(d.get("laius_m"), (s["B"] or 6.0) + .5), arv(d.get("la")), (d.get("pesu") or "").lower(),
                                   arv(d.get("puistetihedus")), arv(d.get("tihendustegur"))))
        elif d.get("toode"):
            hoiatus.append(f"Rida {nr}: tundmatu toode „{d['toode']}“. Kasuta: " + ", ".join(GRUPID))
    return [loigud[n] for n in jarjekord], hoiatus


def kirjuta_naidis(tee):
    read = [VEERUD,
            ["Lõik A", "58.3800, 26.7200", "58.3700, 26.7600", "", "6", "sõidutee", "", "", "", "", "", "", "", ""],
            ["Lõik B", "58.3700, 26.7600", "", "450", "3", "", "Paekillustik", "0/32", "", "", "12", "3.3", "", ""],
            ["Lõik B", "", "", "", "", "", "Täiteliiv", "", "", "", "25", "3.8", "", ""],
            ["Kuressaare plats", "58.2528, 22.4847", "", "120", "10", "parkla", "", "", "", "", "", "", "", ""]]
    with open(tee, "w", encoding="utf-8-sig", newline="") as f:
        csv.writer(f, delimiter=";").writerows(read)


def interaktiivne_projekt():
    print("\nSisesta lõigud (tühi nimi lõpetab).")
    nimed = list(PRESET)
    loigud = []
    while True:
        nimi = input(f"\nLõigu nimi [{'Enter = valmis' if loigud else 'Lõik 1'}]: ").strip()
        if not nimi:
            if loigud:
                break
            nimi = "Lõik 1"
        a = None
        while not a:
            a = loe_koordinaadid(input("  Algus (lat, lon): "))
            if not a:
                print("  Ei saanud aru (nt 58.3800, 26.7200).")
        b_txt = input("  Lõpp (lat, lon, Enter = puudub): ").strip()
        b = loe_koordinaadid(b_txt) if b_txt else None
        auto = hav(a[0], a[1], b[0], b[1]) * 1000 if b else None
        p = arv(input(f"  Pikkus m{f' [{auto:.0f}]' if auto else ''}: "), auto)
        while not p:
            p = arv(input("  Pikkus m (kohustuslik, kui lõppu pole): "))
        print("  Eeltäidis: " + "  ".join(f"{i + 1}) {n}" for i, n in enumerate(nimed)))
        valik = input("  Vali number [1]: ").strip() or "1"
        et = nimed[int(valik) - 1] if valik.isdigit() and 1 <= int(valik) <= len(nimed) else nimed[0]
        B0, kihid = PRESET[et]
        B = arv(input(f"  Katte laius m [{B0:g}]: "), B0)
        loigud.append({"nimi": nimi, "a": a, "b": b, "pikkus": p, "B": B,
                       "kihid": [kiht(g, fr, h, round(B + e, 2)) for g, fr, h, e in kihid]})
        print("  Kihid: " + "; ".join(f"{mat_nimi(L)} {L['h']:g} cm" for L in loigud[-1]["kihid"]))
    return loigud


def _alt(r):
    v = r["valik"]
    return "; ".join([f"{c['nimi']} {c['kokku']:.2f} €/t" for c in r["kand"] if c is not v][:3]) if v else ""


def _kp(v):
    if not v:
        return ""
    if not v["kp"]:
        return "kuupäevata"
    return v["kp"] + (" (üle 12 kuu vana)" if vana_hind(v["kp"]) else "")


def kirjuta_csv(valja, read):
    """CSV: eraldaja ; , komakohad komaga, tekst jutumärkides, UTF-8 BOM – avaneb Eesti Excelis õigesti."""
    f2 = lambda x: "" if x is None else str(round(x, 2)).replace(".", ",")
    with open(valja, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";", quoting=csv.QUOTE_MINIMAL)
        w.writerow(["Lõik", "Kiht", "Materjal", "Paksus cm", "Laius m", "Pikkus m", "Maht m³", "Kogus t", "Karjäär", "Müüja",
                    "Toode", "Tee km", "Teekond", "Praam", "Materjal €/t", "Vedu €/t", "Kokku €/t", "Summa €", "Alternatiivid", "Allikas", "Hinnakirja kuupäev"])
        for r in read:
            v, L = r["valik"], r["L"]
            w.writerow([r["s"]["nimi"], r["li"] + 1, r["voti"], f2(L["h"]), f2(L["w"]), f2(r["s"]["Lm"]), f2(r["m3"]), f2(r["t"]),
                        v["nimi"] if v else "hinnaga toodet ei leitud", v["op"] if v else "", v["toode"] if v else "",
                        f2(v["tee"]) if v else "", ("Google" if v["google"] else "hinnang") if v else "",
                        " + ".join(v["rt"]["praamid"]) if v else "", f2(v["hind"]) if v else "", f2(v["vedu"]) if v else "",
                        f2(v["kokku"]) if v else "", f2(v["kokku"] * r["t"]) if v else "", _alt(r), v["allikas"] if v else "", _kp(v)])


def kirjuta_xlsx(valja, nimi, read, a, hoiatus, google_viga, voti):
    """Vormindatud Exceli fail: Kokkuvõte, Lõigud ja kihid (valemitega), Karjäärid."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    HEAD = PatternFill("solid", fgColor="1E2A26")
    ZEB = PatternFill("solid", fgColor="F4F2EC")
    WH = Font(bold=True, color="FFFFFF")
    ACC = "C2410C"
    EUR, EUR0, INT = '#,##0.00 "€"', '#,##0 "€"', "#,##0"

    def pais(ws, r, nimed, laiused=None):
        for i, n in enumerate(nimed, 1):
            c = ws.cell(r, i, n)
            c.font, c.fill = WH, HEAD
            c.alignment = Alignment(vertical="center", wrap_text=True)
            if laiused:
                ws.column_dimensions[get_column_letter(i)].width = laiused[i - 1]
        ws.row_dimensions[r].height = 30

    wb = Workbook()
    S = wb.active
    S.title = "Kokkuvõte"
    ws = wb.create_sheet("Lõigud ja kihid")
    K = wb.create_sheet("Karjäärid")
    # --- Lõigud ja kihid ---
    pais(ws, 1, ["Lõik", "Kiht", "Materjal", "Paksus cm", "Laius m", "Pikkus m", "Maht m³", "Puistetihedus t/m³", "Tihendus-tegur",
                 "Kogus t", "Karjäär", "Müüja", "Toode", "Tee km", "Teekond", "Praam", "Materjal €/t", "Vedu €/t", "Kokku €/t",
                 "Summa €", "Alternatiivid", "Hinnakirja kuupäev"],
         [20, 6, 30, 9, 8, 10, 10, 11, 10, 10, 30, 24, 28, 9, 9, 18, 11, 10, 11, 13, 44, 24])
    ws.freeze_panes = "A2"
    for i, r in enumerate(read):
        n, v, L = i + 2, r["valik"], r["L"]
        vals = [r["s"]["nimi"], r["li"] + 1, r["voti"], L["h"], L["w"], round(r["s"]["Lm"], 1), f"=F{n}*E{n}*D{n}/100", L["rho"], L["k"],
                f"=G{n}*H{n}*I{n}", v["nimi"] if v else "hinnaga toodet ei leitud", v["op"] if v else "", v["toode"] if v else "",
                round(v["tee"], 1) if v else None, ("Google" if v["google"] else "hinnang") if v else "",
                " + ".join(v["rt"]["praamid"]) if v else "", round(v["hind"], 2) if v else None, round(v["vedu"], 2) if v else None,
                f"=Q{n}+R{n}" if v else None, f"=J{n}*S{n}" if v else None, _alt(r), _kp(v)]
        for j, val in enumerate(vals, 1):
            c = ws.cell(n, j, val)
            if i % 2:
                c.fill = ZEB
        if not v:
            ws.cell(n, 11).font = Font(italic=True, color=ACC)
        ws.cell(n, 2).alignment = Alignment(horizontal="center")
        ws.cell(n, 21).alignment = Alignment(wrap_text=True, vertical="top")
        for col, fmt in ((4, "0"), (5, "0.0#"), (6, INT), (7, INT), (8, "0.00"), (9, "0.00"), (10, INT), (14, "0.0"),
                         (17, EUR), (18, EUR), (19, EUR), (20, EUR0)):
            ws.cell(n, col).number_format = fmt
    last = len(read) + 1
    T = last + 1
    ws.cell(T, 1, "KOKKU")
    for col, f, fmt in ((7, f"=SUM(G2:G{last})", INT), (10, f"=SUM(J2:J{last})", INT), (20, f"=SUM(T2:T{last})", EUR0)):
        ws.cell(T, col, f).number_format = fmt
    for j in range(1, 23):
        c = ws.cell(T, j)
        c.font = Font(bold=True)
        c.border = Border(top=Side(style="medium", color="1E2A26"))
    ws.auto_filter.ref = f"A1:V{last}"
    # --- Kokkuvõte ---
    for col, w in zip("ABCDEFG", (30, 30, 24, 12, 12, 12, 14)):
        S.column_dimensions[col].width = w
    S["A1"] = nimi
    S["A1"].font = Font(bold=True, size=16)
    S["A2"] = f"Karjääriotsija · koostatud {datetime.date.today():%d.%m.%Y} · hinnad ilma KM-ta"
    S["A2"].font = Font(color="6B7570")
    tk = ("Google Routes API (parimad kandidaadid), ülejäänud hinnang" if voti and not google_viga
          else ("Mööda teid, saartele koos praamipiletiga" if any(r["valik"] and r["valik"]["rt"].get("teedevork") for r in read)
                else "Hinnang: linnulend × 1,3, saartele läbi sadamate koos praamipiletiga"))
    par = [("Karjääri valik", "Üks karjäär iga materjali kohta" if a.uks_karjaar else "Odavaim iga lõigu jaoks"),
           ("Veokulu €/t·km", a.veokulu), ("Veoki koorem t", a.koorem), ("Teekond", tk)]
    if getattr(a, "ettevote", None):
        par.append(("Ainult ettevõtted", ", ".join(a.ettevote)))
    for i, (k, v) in enumerate(par):
        S.cell(4 + i, 1, k).font = Font(color="6B7570")
        S.cell(4 + i, 2, v).alignment = Alignment(horizontal="left")
    L_ = "'Lõigud ja kihid'!"
    tots = [("Materjal", f"=SUMPRODUCT({L_}J2:J{last},{L_}Q2:Q{last})", EUR0),
            ("Vedu", f"=SUMPRODUCT({L_}J2:J{last},{L_}R2:R{last})", EUR0),
            ("KOKKU", f"={L_}T{T}", EUR0), ("Kogus t", f"={L_}J{T}", INT),
            ("Veokoormaid (ligikaudu)", f"=SUMPRODUCT(ROUNDUP({L_}J2:J{last}/B6,0))", INT)]
    for i, (k, f, fmt) in enumerate(tots):
        S.cell(10 + i, 1, k).font = Font(bold=True)
        c = S.cell(10 + i, 2, f)
        c.number_format = fmt
        c.alignment = Alignment(horizontal="left")
        c.font = Font(bold=True, size=14 if k == "KOKKU" else 11, color=ACC if k == "KOKKU" else None)
    H0 = 17
    pais(S, H0, ["Materjal", "Karjäär", "Müüja", "Kogus t", "Maht m³", "Keskm. €/t", "Summa €"])
    agg = {}
    for r in read:
        if r["valik"]:
            o = agg.setdefault((r["voti"], r["valik"]["nimi"], r["valik"]["op"]), [0.0, 0.0, 0.0])
            o[0] += r["t"]; o[1] += r["m3"]; o[2] += r["valik"]["kokku"] * r["t"]
    for i, ((vk, kn, op), (t, m3, sm)) in enumerate(sorted(agg.items())):
        rr = H0 + 1 + i
        for j, (val, fmt) in enumerate(((vk, None), (kn, None), (op, None), (t, INT), (m3, INT), (sm / t, EUR), (sm, EUR0)), 1):
            c = S.cell(rr, j, val)
            if fmt:
                c.number_format = fmt
            if i % 2:
                c.fill = ZEB
    wr = H0 + len(agg) + 2
    teated = hoiatus + [f"{r['s']['nimi']}, {r['li'] + 1}. kiht ({r['voti']}): hinnaga toodet ei leitud." for r in read if not r["valik"]]
    if google_viga:
        teated.append(f"Teekonnad on hinnangulised: {google_viga}")
    for i, t in enumerate(teated):
        S.cell(wr + i, 1, "! " + t).font = Font(color=ACC)
    S.cell(wr + len(teated) + 1, 1, "Kogused arvutuvad lehel „Lõigud ja kihid“ valemitega: muuda paksust, laiust, pikkust, "
           "puistetihedust või tihendustegurit ja summad uuenevad. Puistetihedus ja tihendustegur on tüüpilised eeldused.").font = Font(italic=True, color="6B7570")
    # --- Karjäärid ---
    pais(K, 1, ["Karjäär", "Müüja", "Laius", "Pikkus", "Materjalid projektis", "Kogus t", "Hinna allikas"], [32, 26, 10, 10, 44, 10, 50])
    K.freeze_panes = "A2"
    qs = {}
    for r in read:
        v = r["valik"]
        if v:
            o = qs.setdefault(v["id"], {"v": v, "m": [], "t": 0.0})
            if r["voti"] not in o["m"]:
                o["m"].append(r["voti"])
            o["t"] += r["t"]
    for i, o in enumerate(qs.values()):
        v = o["v"]
        row = [v["nimi"], v["op"], v["lat"], v["lon"], "; ".join(o["m"]), o["t"], v["allikas"] or ""]
        for j, val in enumerate(row, 1):
            K.cell(i + 2, j, val)
        K.cell(i + 2, 3).number_format = K.cell(i + 2, 4).number_format = "0.00000"
        K.cell(i + 2, 6).number_format = INT
        if v["allikas"] and v["allikas"].startswith("http"):
            K.cell(i + 2, 7).hyperlink = v["allikas"]
            K.cell(i + 2, 7).font = Font(color="1F6FB2", underline="single")
    for x in (S, ws, K):
        x.page_setup.orientation = "landscape"
        x.page_setup.fitToWidth = 1
        x.page_setup.fitToHeight = 0
        x.sheet_properties.pageSetUpPr.fitToPage = True
    wb.calculation.fullCalcOnLoad = True
    wb.save(valja)


def arvuta(db, pr, loigud, a, voti=None, hoiatus=None):
    """Projekti arvutus: iga lõigu ja kihi kogus ning odavaim karjäär (a: veokulu, koorem, uks_karjaar, ilma_lati, kandidaate,
    soovi korral ettevote = ettevõtete nimed). Tagastab (read, hoiatus, google_viga)."""
    today = datetime.date.today().isoformat()
    tooted = db.execute("""SELECT k.id, k.nimi, k.lat, k.lon, COALESCE(k.tsoon,'MA'), t.tootegrupp, t.toode, t.fraktsioon,
                                  t.hind_eur_t, t.operaator, t.la_klass, t.pesu, t.allikas, t.hind_kuupaev
                           FROM toode t JOIN karjaar k ON k.id = t.karjaar_id
                           WHERE t.hind_eur_t IS NOT NULL AND coalesce(k.luba_kuni,'9999-12-31') >= ? AND (? = 0 OR k.riik = 'EE')""",
                        (today, 1 if a.ilma_lati else 0)).fetchall()
    lubatud = ettevotted.vali(db, getattr(a, "ettevote", None))
    if lubatud is not None:
        tooted = [t for t in tooted if t[0] in lubatud]
    gi_of = {g: i for i, g in enumerate(GRUPID)}

    def sobib(t, L):
        if gi_of.get(t[5]) != L["g"]:
            return False
        if L["fr"] and norm_fr(t[7]) != L["fr"]:
            return False
        if L["g"] in CRUSH and L["la"]:
            m = re.search(r"(\d+)\D*$", t[10] or "")
            if not m or int(m.group(1)) > L["la"]:
                return False
        if L["g"] in SANDG and L["pesu"] and (t[11] or "") != L["pesu"]:
            return False
        return True

    google_viga = None
    read = []
    hoiatus = [] if hoiatus is None else hoiatus
    for s in loigud:
        if not s["a"]:
            hoiatus.append(f"{s['nimi']}: algus puudub või on vigane – jäetud välja.")
            continue
        pikkus = s["pikkus"] or (hav(s["a"][0], s["a"][1], s["b"][0], s["b"][1]) * 1000 if s["b"] else None)
        if not pikkus:
            hoiatus.append(f"{s['nimi']}: pikkus puudub (lisa pikkus_m või lõpp) – jäetud välja.")
            continue
        s["Lm"] = pikkus
        mid = ((s["a"][0] + s["b"][0]) / 2, (s["a"][1] + s["b"][1]) / 2) if s["b"] else s["a"]
        z = pr.tsoon(*mid)
        for li, L in enumerate(s["kihid"]):
            m3 = pikkus * L["w"] * L["h"] / 100
            t = m3 * L["rho"] * L["k"]
            C = {}
            for tt in tooted:
                if not sobib(tt, L):
                    continue
                kid = tt[0]
                if kid in C and C[kid]["hind"] <= tt[8]:
                    continue
                rt = C[kid]["rt"] if kid in C else pr.teekond(mid, z, (tt[2], tt[3]), tt[4], TEGUR, a.veokulu, a.koorem)
                C[kid] = {"id": kid, "nimi": tt[1], "lat": tt[2], "lon": tt[3], "toode": tt[6], "hind": tt[8], "op": tt[9],
                          "allikas": tt[12], "kp": tt[13] or "", "rt": rt, "tee": rt["tee"], "min": rt.get("min"), "google": False,
                          "vedu": rt["vedu"], "kokku": tt[8] + rt["vedu"]}
            kand = sorted(C.values(), key=lambda c: c["kokku"])
            if voti and kand and not google_viga:
                valik = kand[:a.kandidaate]
                try:
                    tk = google_teekonnad(db, voti, mid[0], mid[1], [(c["lat"], c["lon"]) for c in valik])
                    for c in valik:
                        v = tk.get((c["lat"], c["lon"]))
                        if v:
                            c["tee"], c["min"], c["google"] = v[0], v[1], True
                            c["vedu"] = max(0.0, v[0] - c["rt"]["praami_km"]) * a.veokulu + c["rt"]["tasu"]
                            c["kokku"] = c["hind"] + c["vedu"]
                    kand.sort(key=lambda c: c["kokku"])
                except RuntimeError as e:
                    google_viga = str(e)
            read.append({"s": s, "li": li, "L": L, "t": t, "m3": m3, "C": {c["id"]: c for c in kand}, "kand": kand,
                         "valik": kand[0] if kand else None, "voti": mat_nimi(L)})

    if a.uks_karjaar:
        grupid = {}
        for r in read:
            grupid.setdefault(r["voti"], []).append(r)
        for vk, rs in grupid.items():
            ids = set(rs[0]["C"])
            for r in rs[1:]:
                ids &= set(r["C"])
            if not ids:
                hoiatus.append(f"{vk}: ükski karjäär ei kata kõiki lõike – valitud odavaim iga lõigu jaoks.")
                continue
            parim = min(ids, key=lambda i: sum(r["C"][i]["kokku"] * r["t"] for r in rs))
            for r in rs:
                r["valik"] = r["C"][parim]

    # maavaravaru kontroll: kogu projekti vajadus karjääri ja materjali kaupa
    vaj = {}
    for r in read:
        if r["valik"]:
            o = vaj.setdefault((r["valik"]["id"], r["L"]["g"]), [r["valik"]["nimi"], 0.0])
            o[1] += r["t"]
    for (kid, g), (knimi, tn) in vaj.items():
        v = varu(db, kid, GRUPID[g] if isinstance(g, int) else g)
        if not v:
            continue
        if tn > v["kaevandatav"]:
            hoiatus.append(f"{knimi}: projekti vajadus {tuh(tn)} t ületab registri järgi kaevandatava jääkvaru (~{tuh(v['kaevandatav'])} t).")
        elif v["vaba"] is not None and tn > v["vaba"]:
            hoiatus.append(f"{knimi}: projekti vajadus {tuh(tn)} t on suurem kui ühe aasta vaba maht (~{tuh(v['vaba'])} t/a = loa aastamäär − 5 a keskmine kaevandamine); tarne võib venida üle aasta.")

    return read, hoiatus, google_viga


def main():
    p = argparse.ArgumentParser(description="Projekti lõigud ja kihid -> kogused ja odavaimad karjäärid")
    p.add_argument("fail", nargs="?", help="projektifail (CSV, eraldaja ;)")
    p.add_argument("--veokulu", type=float, default=0.20, help="€/t·km, vaikimisi 0.20")
    p.add_argument("--koorem", type=float, default=25.0, help="veoki koorem t, vaikimisi 25")
    p.add_argument("--uks-karjaar", action="store_true", help="üks karjäär iga materjali kohta (vähem tarnijaid)")
    p.add_argument("--ilma-lati", action="store_true", help="jäta Läti karjäärid välja")
    p.add_argument("--ettevote", action="append", metavar="NIMI",
                   help="ainult selle ettevõtte karjäärid (nimi või osa nimest, nt TREV-2; mitme jaoks korda või eralda komaga)")
    p.add_argument("--ilma-google", action="store_true", help=argparse.SUPPRESS)
    p.add_argument("--kandidaate", type=int, default=8, help=argparse.SUPPRESS)
    p.add_argument("--valja", help="tulemuse fail (.xlsx või .csv; vaikimisi <projekt>_tulemus.xlsx, kui openpyxl on olemas)")
    p.add_argument("--csv", action="store_true", help="kirjuta tulemus CSV-na (Exceli asemel)")
    p.add_argument("--naidis", action="store_true", help="kirjuta näidisfail projekt_naidis.csv ja lõpeta")
    a = p.parse_args()

    if a.naidis:
        t = os.path.join(HERE, "projekt_naidis.csv")
        kirjuta_naidis(t)
        print(f"Näidisfail kirjutatud: {t}")
        return
    if not os.path.exists(DB):
        sys.exit(f"Andmebaasi ei leitud: {DB}")

    interaktiivne = a.fail is None and sys.stdin.isatty()
    hoiatus = []
    if a.fail is None and interaktiivne:
        t = input("Projektifail (CSV, Enter = sisesta lõigud siin; 'n' = loo näidisfail): ").strip().strip('"')
        if t.lower() == "n":
            t = os.path.join(HERE, "projekt_naidis.csv")
            kirjuta_naidis(t)
            print(f"Näidisfail kirjutatud: {t}. Muuda seda Excelis/tekstiredaktoris ja käivita uuesti.")
            return
        a.fail = t or None
        if not a.uks_karjaar:
            a.uks_karjaar = input("Karjääri valik: 1) odavaim iga lõigu jaoks  2) üks karjäär iga materjali kohta [1]: ").strip() == "2"
    if a.fail:
        if not os.path.exists(a.fail) and os.path.exists(os.path.join(HERE, a.fail)):
            a.fail = os.path.join(HERE, a.fail)
        loigud, hoiatus = loe_projekt(a.fail)
        nimi = os.path.splitext(os.path.basename(a.fail))[0]
    elif interaktiivne:
        loigud = interaktiivne_projekt()
        nimi = "projekt"
    else:
        sys.exit("Anna projektifail: python projekt.py projekt.csv  (näidis: python projekt.py --naidis)")

    db = sqlite3.connect(DB)
    pr = Praamid(db)
    voti = None if a.ilma_google else loe_voti(interaktiivne)
    read, hoiatus, google_viga = arvuta(db, pr, loigud, a, voti, hoiatus)

    # ---------- väljund ----------
    ok = [r for r in read if r["valik"]]
    mat = sum(r["valik"]["hind"] * r["t"] for r in ok)
    ved = sum(r["valik"]["vedu"] * r["t"] for r in ok)
    tonn = sum(r["t"] for r in ok)
    koormad = sum(math.ceil(r["t"] / a.koorem) for r in ok)
    print(f"\n=== {nimi} | {'üks karjäär materjali kohta' if a.uks_karjaar else 'odavaim iga lõigu jaoks'} | "
          f"veokulu {a.veokulu} €/t·km, koorem {a.koorem:g} t ===")
    if google_viga:
        print(f"(Teekonnad on hinnangulised: {google_viga})")
    elif voti:
        print(f"(Iga kihi {a.kandidaate} parima kandidaadi teekond: Google Routes API; ülejäänud hinnang)")
    else:
        print("(Tee km: mööda teid, saartele koos praamiga; karjääri sissesõit hinnanguline.)" if pr.vork
              else "(Tee km on hinnang: linnulend × 1,3, saartele läbi sadamate. Täpsuse jaoks lisa teedevork.bin.gz.)")
    for h in hoiatus:
        print("! " + h)
    for r in read:
        if not r["valik"]:
            print(f"! {r['s']['nimi']}, {r['li'] + 1}. kiht ({r['voti']}): hinnaga toodet ei leitud.")

    print(f"\n{'Lõik / kiht':<38} {'t':>8} {'karjäär':<32} {'tee km':>7} {'mat €/t':>7} {'vedu €/t':>8} {'summa €':>10}")
    for r in ok:
        v = r["valik"]
        km = f"{v['tee']:.1f}" if v["google"] or v["rt"].get("teedevork") else f"~{v['tee']:.0f}"
        prm = " [praam: " + " + ".join(v["rt"]["praamid"]) + "]" if v["rt"]["praamid"] else ""
        lk = f"{r['s']['nimi']} {r['li'] + 1}. {r['voti']}"
        print(f"{lk[:38]:<38} {r['t']:8.0f} {v['nimi'][:32]:<32} {km:>7} {v['hind']:7.2f} {v['vedu']:8.2f} {v['kokku'] * r['t']:10,.0f}{prm}{' [! vana hinnakiri ' + v['kp'] + ']' if vana_hind(v['kp']) else ''}")

    print("\nMaterjalid:")
    kokku = {}
    for r in ok:
        k = (r["voti"], r["valik"]["nimi"], r["valik"]["op"])
        o = kokku.setdefault(k, [0.0, 0.0, 0.0])
        o[0] += r["t"]; o[1] += r["m3"]; o[2] += r["valik"]["kokku"] * r["t"]
    for (vk, kn, op), (t, m3, sm) in sorted(kokku.items()):
        print(f"  {vk:<34} {t:9.0f} t {m3:8.0f} m³  {kn} ({op})  {sm / t:6.2f} €/t  {sm:10,.0f} €")
    nv = sum(1 for r in ok if vana_hind(r["valik"]["kp"]))
    if nv:
        print(f"\nNB! {nv} kihi hind pärineb üle 12 kuu vanast hinnakirjast – küsi kehtiv hind (python muuda_hind.py).")
    print(f"\nKOKKU: materjal {mat:,.0f} € + vedu {ved:,.0f} € = {mat + ved:,.0f} € (ilma KM-ta) | {tonn:,.0f} t, ~{koormad} veokoormat")

    try:
        import openpyxl  # noqa: F401
        xlsx_ok = True
    except ImportError:
        xlsx_ok = False
    laiend = ".csv" if a.csv or not xlsx_ok else ".xlsx"
    valja = a.valja or os.path.join(os.path.dirname(os.path.abspath(a.fail)) if a.fail else HERE, f"{nimi}_tulemus{laiend}")
    if valja.lower().endswith(".xlsx") and xlsx_ok:
        kirjuta_xlsx(valja, nimi, read, a, hoiatus, google_viga, voti)
    else:
        if valja.lower().endswith(".xlsx"):
            valja = valja[:-5] + ".csv"
            print("(openpyxl puudub – kirjutan CSV. Exceli jaoks: pip install openpyxl)")
        kirjuta_csv(valja, read)
    print(f"Tulemus salvestatud: {valja}")


if __name__ == "__main__":
    main()
