# Spēļu kaste (v7.14.0)

Piecas loģikas un galda spēles vienā ātrā bezsaistes PWA lietotnē. Bez būvēšanas soļa — tīrs HTML/CSS/JS, gatavs izvietošanai uz jebkuru **HTTPS** statisko serveri (piemēram, GitHub Pages).

## Iekļautās spēles un faili
| Fails | Apraksts |
|---|---|
| `index.html`, `hub.css`, `hub.js` | Sākuma ekrāns (5 spēļu izvēlne, pēdējās spēles birka „Turpināt”, rekordu žetoni, bezsaistes statuss, JSON rezerves kopijas) |
| `spele15.html/.css/.js` | **Spēle 15** — klasiskā bīdāmo skaitļu mīkla (3×3, 4×4, 5×5) |
| `koka-bloki.html/.css/.js` | **Koka Bloki** — 9×9 figūru likšanas un rindu/kvadrātu attīrīšanas spēle ar materiālu tēmām |
| `sastregums.html/.css/.js` | **Sastrēgums** — Rush Hour tipa bloku spēle ar bezgalīgiem līmeņiem un BFS mājieniem |
| `bumbas-cels.html/.css/.js` | **Bumbas ceļš** — slīdošo cauruļu bloku mīkla ar 3 zvaigznēm, BFS mājieniem un līmeņu režģi |
| `dambrete.html/.css/.js` | **Dambrete** — klasiskā 8×8 dambrete pret AI (Viegls, Vidējs, Grūts) ar lidojošām dāmām un mājieniem |
| `shared.css`, `shared.js` | Kopīgie MD3 krāsu marķieri, lokālie fonti, dienas/nakts režīms, drošs `localStorage` (`SK`) un Service Worker atjauninātājs |
| `sw.js` | Service Worker kešatmiņa (`VERSION = '7.14.0'`) pilnam darbam bez interneta |
| `manifest.json` | PWA manifests ar ātrajām saīsnēm un adaptīvajām ikonām |
| `fonts/` | Lokāli `Nunito` fonti (`latin` + `latin-ext` ar pilnu latviešu burtu atbalstu) |
| `icon-*.png/svg` | PWA ikonas (`any`, `maskable`, `monochrome`, `apple-touch-icon.png`) |
| `tests/smoke.js` | Automātiskie Playwright pārlūka un bezsaistes testi |

## Publicēšana (GitHub Pages / HTTPS)
1. Izpako šo ZIP arhīvu saknes mapē (neveido papildu apakšmapi).
2. Augšupielādē visus failus savā GitHub Pages repozitorijā.
3. Atverot lietotni ierīcē, apakšā parādīsies paziņojums **„Pieejama jauna versija → Atjaunināt”**, kas ielādēs jaunāko versiju arī bezsaistes režīmā.
