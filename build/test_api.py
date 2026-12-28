from fastapi.testclient import TestClient
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
t0 = time.time()
from api.main import app
c = TestClient(app)
print("käivitus", round(time.time() - t0, 1), "s", c.get("/api/tervis").json())
t0 = time.time()
r = c.post("/api/otsi", json={"lat": 59.18, "lon": 25.17, "toode": "Purustatud kruus", "fraktsioon": "0/32", "kogus": 500, "top": 3}).json()
print("otsi", round(time.time() - t0, 2), "s", [(x["nimi"], x["kokku"], x["tee_km"], x["varu_hoiatus"]) for x in r["tulemused"]])
r = c.post("/api/otsi", json={"lat": 58.25, "lon": 22.48, "toode": "paekillustik", "fraktsioon": "0/32", "top": 2}).json()
print("saar", [(x["nimi"], x["kokku"], x["praamid"]) for x in r["tulemused"]])
print("vale toode", c.post("/api/otsi", json={"lat": 59, "lon": 25, "toode": "banaan"}).status_code)
csv = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "projekt_naidis.csv"), encoding="utf-8-sig").read()
r = c.post("/api/projekt", json={"csv": csv}).json()
print("projekt", r["kokku"], len(r["read"]), r["hoiatused"][:2])
r = c.post("/api/projekt", json={"loigud": [{"nimi": "Kergtee", "algus": [59.18, 25.17], "pikkus_m": 30000,
           "kihid": [{"toode": "täiteliiv", "paksus_cm": 30, "laius_m": 4}]}]}).json()
print("projekt json", r["kokku"], r["read"][0]["karjaar"], r["hoiatused"])
x = c.post("/api/projekt/xlsx", json={"csv": csv})
print("xlsx", x.status_code, len(x.content), x.headers["content-type"][:40])
print("tooted", [t["toode"] for t in c.get("/api/tooted").json()][:3])
# ettevõtete valik: ainult valitud ettevõtte karjäärid ja hinnad samad mis ilma valikuta
o = {"lat": 59.18, "lon": 25.17, "toode": "Purustatud kruus", "fraktsioon": "0/32", "top": 200}
koik = {x["karjaar_id"]: x["kokku"] for x in c.post("/api/otsi", json=o).json()["tulemused"]}
trev = c.post("/api/otsi", json={**o, "ettevotted": ["trev-2-grupp"]}).json()["tulemused"]
assert trev and all(koik[x["karjaar_id"]] == x["kokku"] for x in trev) and len(trev) < len(koik)
kaks = c.post("/api/otsi", json={**o, "ettevotted": ["trev-2-grupp", "moreen"]}).json()["tulemused"]
assert {x["karjaar_id"] for x in trev} <= {x["karjaar_id"] for x in kaks}
assert c.post("/api/otsi", json={**o, "ettevotted": ["banaan"]}).status_code == 422
e = c.get("/api/ettevotted").json()
r = c.post("/api/projekt", json={"csv": csv, "ettevotted": ["Eesti Killustik", "Moreen"]}).json()
m = {x["myyja"] for x in r["read"] if x["karjaar"]}
assert m and m <= {"Eesti Killustik OÜ", "OÜ Moreen"} and r["kokku"]["kokku"] > 0, m
print("ettevõtted", len(e), e[0], "| TREV-2:", len(trev), "karjääri", len(koik), "seast |", r["kokku"])
