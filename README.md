# Karjääriotsija

**Krister Leppiku projekt.** Tööriist tee- ja kõnniteeehituse materjalide (liiv, kruus, killustik jm) odavaima või lähima karjääri leidmiseks Eestis ja Põhja-Lätis: materjali hind + vedu mööda teid (OpenStreetMapi teedevõrk), praamid saartele, maavaravarud ja projektirežiim lõikude ja kihtidega.

Veebileht: https://dreammmest.github.io/karjaariotsija/

## Ülesehitus

```
karjaarid.db          andmebaas (karjäärid, tooted ja hinnad, praamid, maavaravarud)
teedevork.bin.gz      OpenStreetMapi teedevõrk (veokite kiirused, praamid)
leia_karjaar.py       Python: odavaim/lähim karjäär ühele objektile (käsurida)
projekt.py            Python: projekt lõikude ja kihtidega -> kogused, karjäärid, Excel
ettevotted.py         Python: loa omanike ja müüjate nimekujudest üks ettevõtete loend
muuda_hind.py         Python: hindade parandamine ja ajalugu
varud/                maavarade registri eksport ja import (tabel varu)
api/main.py           Python backend (FastAPI): /api/otsi, /api/projekt, /api/projekt/xlsx
web/                  veebilehe lähtefailid (index.html, css/, js/, data/geo.json)
build/build.py        ehitus: andmebaas + lähtefailid -> dist/site (GitHub Pages) ja üksikfailid
.github/workflows/    GitHub Actions: iga muudatuse järel test + ehitus + avaldamine
render.yaml           Pythoni API tasuta Render.com teenusena
```

GitHub Actions käivitab iga muudatuse järel Pythoni: kontrollib arvutusi (`build/test_api.py`), ehitab andmebaasist veebilehe andmefailid (`build/build.py`) ja avaldab lehe. Veebileht arvutab teekonnad ise brauseris; kui GitHubi muutujas `KARJAAR_API_URL` on Pythoni serveri aadress, küsib leht hinnad ja järjestuse serverilt ning kasutab brauseri arvutust ainult siis, kui server ei vasta.

Kitsal ekraanil (telefon ja püstine tahvel, kuni 900 px) on lehel kolm vaadet, mida vahetab alumine riba: otsing, tulemus ja kaart. Tabelite read laotakse seal kirjeteks, et ükski veerg ei jääks ekraanilt välja. Kood: `web/js/telefon.js` ja `web/css/lisad.css` lõpp.

## Kasutamine arvutis

```
python leia_karjaar.py                      # küsib toote, fraktsiooni ja koordinaadid
python projekt.py projekt_naidis.csv        # projekti arvutus, tulemus Excelis (pip install openpyxl)
python leia_karjaar.py "Purustatud kruus" 0/32 59.18 25.17 --ettevote TREV-2   # ainult ühe ettevõtte karjäärid (ka projekt.py)
python ettevotted.py trev                   # ettevõtete nimed, tunnused ja karjääride arv
python build/build.py                       # ehita veebileht kausta dist/
python muuda_hind.py --impordi hinnamuudatused.json   # veebilehel parandatud/lisatud hinnad (ka uued oma tooted) andmebaasi
pip install -r api/requirements.txt
uvicorn api.main:app --reload               # API: http://127.0.0.1:8000/docs
```

## Ettevõtete valik

Veebilehe rippmenüü „Ettevõtted“ jätab arvutustesse ja kaardile ainult valitud ettevõtete karjäärid. Valik kehtib otsingus (odavaim ja lähim), projektis ja distantsikaardil ning läheb kaasa salvestuse ja lingiga. Karjäär kuulub ettevõttele, kui ettevõte on loa omanik või müüb selle karjääri tooteid. Ettevõtete loendi koostab andmebaasist `ettevotted.py`, veebilehe osa on failis `web/js/ettevotted.js`. API-s on sama valik väljal `ettevotted`.

## Google'i kaart ja liiklusinfo

Kaardinupp „Google“ näitab Google'i kaarti koos liiklusinfoga ametliku teenuse [Map Tiles API](https://developers.google.com/maps/documentation/tile) kaudu. Selleks on vaja API võtit:

1. Loo [Google Cloudis](https://console.cloud.google.com/google/maps-apis) projekt, lülita sisse arveldus (Billing) ja teenus „Map Tiles API“ ning loo API võti.
2. Piira võtit: „Websites“ alla `https://dreammmest.github.io/*` ja „API restrictions“ alla ainult „Map Tiles API“.
3. Sea „Quotas“ all päevapiiriks 3000 kaardipilti. Nii ei lähe kasutus üle tasuta mahu, mis on 100 000 kaardipilti kuus.

Võtme saab kasutusele võtta kahel viisil:

- **Ainult endale:** kleebi võti veebilehel nupu „Google“ alla. See jääb ainult sellesse brauserisse.
- **Kõigile külastajatele:** lisa GitHubis saladus `GOOGLE_MAPS_KEY` (Settings → Secrets and variables → Actions) ja käivita töövoog uuesti. Võti on siis veebilehe koodis nähtav nagu iga Google'i kaardiga lehe puhul, seega peavad piirangud (punktid 2 ja 3) olema enne paigas.

Võtit ei tohi lisada repositooriumisse. Ilma võtmeta avab sama nupp lingi, millega saab sama vaate koos liiklusega avada Google Mapsis. Kood: `web/js/google.js`.

## Salvestamine ja jagamislink

Otsingu või projekti saab veebilehel nimega salvestada (ainult kasutaja enda brauserisse) ja lingina jagada. Link sisaldab sisendit aadressi #-osas, mida brauser serverile ei saada; karjäärid ja hinnad arvutatakse avamisel uuesti. Käsitsi sisestatud hinnad lähevad kaasa ainult saatja valikul. Kood: `web/js/salvestus.js`.

```
https://dreammmest.github.io/karjaariotsija/#koht=58.38000,26.72000&toode=paekillustik&fr=16/32&kogus=850
```

Otsingu parameetrid: `koht` (laius,pikkus), `toode`, `fr`, `kogus` (t), `la`, `pesu` (pestud või pesemata), `vedu` (€/t·km), `koorem` (t), `jarjestus=lahim`, `luba=koik`, `hinnata=1`, `lati=0`, `ettevote` (tunnused komaga, nt `trev-2-grupp,moreen`). Projekti link (`#projekt=…`) on pakitud kujul.

## Andmete seis

- Hinnad, fraktsioonid ja tooted: müüjate hinnakirjad kontrollitud 28.12.2026 (Läti LVM 09.11.2026). Muudatuste logi: `python muuda_hind.py --ajalugu`.
- Load, omanikud, kehtivus ja maavaravarud: maavarade registri väljavõte 30.11.2026.
- Asukohad: mäeeraldiste kaardikiht (seis 10.12.2024), uuematel lubadel taotluse või rendilepingu piir. Kus täpset piiri veel ei ole, on asukoht maardla järgi ligikaudne ja see on andmebaasis kirjas (tabel `karjaar`, veerg `markus`).

Andmed: Maa- ja Ruumiameti maavarade register, LVĢMC (Läti), ettevõtete avalikud hinnakirjad, praamid.ee, veeteed.com, © OpenStreetMapi kaastöötajad (ODbL).
