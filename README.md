# Karjääriotsija

**Krister Leppiku projekt.** Tööriist tee- ja kõnniteeehituse materjalide (liiv, kruus, killustik jm) odavaima või lähima karjääri leidmiseks Eestis ja Põhja-Lätis: materjali hind + vedu mööda teid (OpenStreetMapi teedevõrk), praamid saartele, maavaravarud ja projektirežiim lõikude ja kihtidega.

Veebileht: https://dreammmest.github.io/karjaariotsija/

## Ülesehitus

```
karjaarid.db          andmebaas (karjäärid, tooted ja hinnad, praamid, maavaravarud)
teedevork.bin.gz      OpenStreetMapi teedevõrk (veokite kiirused, praamid)
leia_karjaar.py       Python: odavaim/lähim karjäär ühele objektile (käsurida)
projekt.py            Python: projekt lõikude ja kihtidega -> kogused, karjäärid, Excel
muuda_hind.py         Python: hindade parandamine ja ajalugu
varud/                maavarade registri eksport ja import (tabel varu)
api/main.py           Python backend (FastAPI): /api/otsi, /api/projekt, /api/projekt/xlsx
web/                  veebilehe lähtefailid (index.html, css/, js/app.js, data/geo.json)
build/build.py        ehitus: andmebaas + lähtefailid -> dist/site (GitHub Pages) ja üksikfailid
.github/workflows/    GitHub Actions: iga muudatuse järel test + ehitus + avaldamine
render.yaml           Pythoni API tasuta Render.com teenusena
```

GitHub Actions käivitab iga muudatuse järel Pythoni: kontrollib arvutusi (`build/test_api.py`), ehitab andmebaasist veebilehe andmefailid (`build/build.py`) ja avaldab lehe. Veebileht arvutab teekonnad ise brauseris; kui GitHubi muutujas `KARJAAR_API_URL` on Pythoni serveri aadress, küsib leht hinnad ja järjestuse serverilt ning kasutab brauseri arvutust ainult siis, kui server ei vasta.

## Kasutamine arvutis

```
python leia_karjaar.py                      # küsib toote, fraktsiooni ja koordinaadid
python projekt.py projekt_naidis.csv        # projekti arvutus, tulemus Excelis (pip install openpyxl)
python build/build.py                       # ehita veebileht kausta dist/
python muuda_hind.py --impordi hinnamuudatused.json   # veebilehel parandatud/lisatud hinnad (ka uued oma tooted) andmebaasi
pip install -r api/requirements.txt
uvicorn api.main:app --reload               # API: http://127.0.0.1:8000/docs
```

## Andmete seis

- Hinnad, fraktsioonid ja tooted: müüjate hinnakirjad kontrollitud 28.12.2026 (Läti LVM 09.11.2026). Muudatuste logi: `python muuda_hind.py --ajalugu`.
- Load, omanikud, kehtivus ja maavaravarud: maavarade registri väljavõte 30.11.2026.
- Asukohad: mäeeraldiste kaardikiht (seis 10.12.2024), uuematel lubadel taotluse või rendilepingu piir. Kus täpset piiri veel ei ole, on asukoht maardla järgi ligikaudne ja see on andmebaasis kirjas (tabel `karjaar`, veerg `markus`).

Andmed: Maa- ja Ruumiameti maavarade register, LVĢMC (Läti), ettevõtete avalikud hinnakirjad, praamid.ee, veeteed.com, © OpenStreetMapi kaastöötajad (ODbL).
