"""Impordi maavarade registri mäeeraldiste varud (xgis2 Maardlad: Mäeeraldiste CSV eksport) andmebaasi tabelisse varu.
Kasutus: python varud/import_varud.py varud/maeeraldised_5a.csv [seisuga 2026-11-30]"""
import csv, sqlite3, sys, os, datetime
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
f = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "varud", "maeeraldised_5a.csv")
seis = sys.argv[2] if len(sys.argv) > 2 else datetime.date.today().isoformat()
def arv(x):
    try: return abs(float((x or "0").replace(",", ".")))
    except ValueError: return 0.0
raw = open(f, "rb").read()
try: txt = raw.decode("utf-8-sig")
except UnicodeDecodeError: txt = raw.decode("cp1257")
rows = list(csv.DictReader(txt.splitlines(), delimiter=";"))
c = sqlite3.connect(os.path.join(HERE, "karjaarid.db"))
c.execute("drop table if exists varu")
c.execute("""create table varu(id integer primary key, loa_number text, karjaar_id integer, maeeraldis text, kasutusala text, uhik text,
  jaakvaru real, kaevandatav real, kaevandatav_max real, kaevandatud_5a_keskm real, kaevandatud_jooksev real,
  max_aastamaar real, keskm_aastamaar real, aastamaar_tase text, aastaid_loa_lopuni real, ammendumise_aasta integer, seis text)""")
Q = {}
for i, l in c.execute("select id, loa_number from karjaar where riik='EE'"):
    Q.setdefault(l, i)
n = m = 0
for r in rows:
    k = r.get("kasutusala")
    if not k: continue
    loa = r["loa nr"].strip("'")
    qid = Q.get(loa)
    c.execute("insert into varu(loa_number,karjaar_id,maeeraldis,kasutusala,uhik,jaakvaru,kaevandatav,kaevandatav_max,kaevandatud_5a_keskm,"
              "kaevandatud_jooksev,max_aastamaar,keskm_aastamaar,aastamaar_tase,aastaid_loa_lopuni,ammendumise_aasta,seis) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
              (loa, qid, r["mäeeraldise nimetus"], k, r["kasutusala ühik"], arv(r["plokkide jääkvaru päringu hetkel"]),
               arv(r["kaevandatav jääkvaru päringu hetkel"]),
               arv(r["kasutusala maksimaalse aastamääraga korrigeeritud kaevandatav jääkvaru"]),
               arv(r["kaevandatud maht 1-5 aastat tagasi keskmine"]), arv(r["kaevandatud maht jooksval aastal"]),
               arv(r["kasutusala maksimaalne aastamäär"]) or arv(r["mäeeraldise maksimaalne aastamäär"]),
               arv(r["kasutusala keskmine aastamäär"]) or arv(r["mäeeraldise keskmine aastamäär"]),
               "kasutusala" if (arv(r["kasutusala maksimaalne aastamäär"]) or (not arv(r["mäeeraldise maksimaalne aastamäär"]) and arv(r["kasutusala keskmine aastamäär"]))) else "mäeeraldis",
               arv(r["kehtivusaja lõpuni jäänud aastate arv"]), int(arv(r["oodatav kaevandatava varu ammendumise aasta"])), seis))
    n += 1; m += qid is not None
c.commit()
print(f"varu: {n} rida, neist {m} seotud meie karjääridega ({len(set(x for (x,) in c.execute('select karjaar_id from varu where karjaar_id is not null')))} karjääri)")
