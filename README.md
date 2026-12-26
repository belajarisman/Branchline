# Branchline

A browser game for learning bronchial anatomy, Kurimoto's bronchial branch tracing (枝読み, *edayomi*) and eight interventional bronchoscopy procedures.

Read a synthetic chest CT, pick the branch at every split, turn the CT to match the scope, navigate to the lesion, find it with radial ultrasound, sample it, and review the score.

**For education only.** The patients are invented and the airway is a model. Do not use it to plan or guide care. Published trials of video games have not shown better bronchoscopy skill.

## What is in it

- **Six peripheral lesion cases**, right and left, upper to basal, each with a pre-procedure decision, CT tracing, navigation, radial EBUS, sampling and review.
- **Eight interventional procedure cases**, each with decisions, hands-on steps, instruments and a review with sources. A step card explains every hands-on part: what the picture shows, what to do, and which keys do it. **Step guide** (G) opens it again:
  1. Massive hemoptysis: clear the good lung, iced saline, balloon, embolisation
  2. Fluoroscopy and cone beam CT: C-arm angles, false overlap, three-plane check
  3. Central airway obstruction: argon plasma, coring, tamponade, stent
  4. EBUS with tuberculosis and lung cancer: stations 4L, 7, 4R, 11Rs
  5. Toilet bronchoscopy: short suction, saline, saturation limits
  6. Endobronchial valves: Chartis, sizing, closing every segment
  7. Targeted lung denervation, shown as investigational, on a labelled cross-section of the bronchus
  8. Endobronchial Watanabe spigot: finding and plugging an air leak
- **Airway inspection**: 18 segments, scored on segments seen, steps in order, and time.
- **Orifice drill**: ten random openings with the scope rolled at random.
- **Guided** and **Unassisted** play.
- **English and Indonesian**, switchable at any moment. Indonesian terms follow the PDPI glossary.
- **Installable**: from the start page or Settings, on computers, Android, iPhone and iPad. It then opens in its own window and plays without a connection. With a connection the newest version always loads first.
- **Fits the device**: the picture comes first. On a wide screen it takes the full height, with text and controls beside it; on a tall one it takes the full width. Text and buttons grow with the screen.
- **Three looks**: Washi Blueprint (light, the default), Aizome Night-Scope (dark indigo) and Sumi & Neon Jade (charcoal hybrid). In all three, green marks a correct path or a safe value, gold a target or score, and violet a warning; red is left to blood and tissue. Only the interface and the airway map change: the view through the bronchoscope, blood, mucus, tumour and the CT, X-ray and ultrasound pictures keep their real colours in every look. A test checks the contrast of each look: at least 7:1 for running text and 5:1 for state words and button labels.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Go in, pull back | W, S | Slide the insertion tube with the right thumb |
| Turn the scope | A, D or left, right | Slide the control head sideways with the left thumb |
| Bend the tip | Up, down | Slide the lever up or down with the left thumb |
| Suction | Hold Space | Hold Suction |
| Use the tool in hand | Hold Enter | Hold the coloured button |
| Pick a tool | 1 to 5 | Tap it |
| Lidocaine, oxygen, hint, names | L, O, H, N | Buttons |
| Step guide in a procedure | G | Book button |
| CT slices, openings, choose | W and S, A and D, Enter | Slide bar, tap the lumen |

The screen switches between the two as soon as you use the other one. Settings can fix it. The lever works as on most scopes: down bends the tip up. Settings can switch that off.

The scope has the limits of a current slim bronchoscope: the tip bends 210° up and 130° down, and the insertion tube turns 120° each way and then stops.

## Run it

```
npm install      # once, for the bundler
npm start        # http://localhost:8080, straight from src/
npm test         # anatomy, playability, language, contrast and install checks
npm run build    # packs src/ into index.html and copies the four app files beside it
```

## Put it online

The whole game is one file, `index.html`, built from `src/`. Four more make it installable and playable without a connection: `manifest.webmanifest`, `sw.js`, `icon-192.png` and `icon-512.png`. All five go side by side; the game also runs with `index.html` alone, even opened from disk.

**GitHub Pages**: put the five files at the top of a public repository, open **Settings**, **Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

**Cloudflare**: in **Workers & Pages** choose **Create application** and pick the repository. Name the Worker `branchline`, leave the build command empty and use `npx wrangler deploy` as the deploy command. `.assetsignore` keeps everything else off the site.

`CARA-DEPLOY.md` has the steps in Indonesian, using only the browser.

## How it works

One dataset, `src/js/airway-data.js`, drives everything, so a route read on the CT is the route the scope takes.

| File | Job |
|---|---|
| `tools/airway-source.mjs` | Hand-set central, segmental and subsegmental airways |
| `tools/build-airway.mjs` | Grows the smaller airways and writes the dataset (`npm run build:airway`) |
| `src/js/airway.js` | Names, lumen distance field, orifice clock positions |
| `src/js/ct.js` | Computes CT slices live, with vessels, mediastinum and lesion |
| `src/js/mesher.js`, `scope-view.js` | Airway walls and the endoscopic picture (WebGL 2) |
| `src/js/controls.js` | Keyboard and the see-through bronchoscope for touch |
| `src/js/scope-sim.js` | Insertion, torque, tip flexion, wall contact, wedging |
| `src/js/ebus.js` | Radial probe path and ultrasound picture |
| `src/js/cases.js`, `sources.js` | Lesion cases and citations, in both languages |
| `src/js/proc-*.js`, `procs.js` | The eight procedures: text, script and scoring |
| `src/js/briefs.js` | Step cards for the procedures, in both languages |
| `src/js/phase-proc.js`, `kit.js` | What the procedures share: steps, tools, balloon, bleeding, mucus, monitors, convex EBUS |
| `src/js/props.js`, `fx.js` | Tumour, stent, valve, spigot and balloon shapes; spray and suction |
| `src/js/i18n.js`, `prefs.js` | Language, look, input and settings |
| `src/js/theme.js` | Colours of the canvases and 3D views in each look (page colours are in `src/css/style.css`) |
| `tools/bundle.mjs` | Packs everything into `index.html` and copies the app files |
| `src/sw.js`, `src/manifest.webmanifest`, `src/js/install.js` | Installing, playing without a connection, full screen |

To add a case, copy an entry in `cases.js` and set `target` to any branch id, such as `RB3aiiβ`. Write each text as `L('English', 'Indonesia')`.

## Please check before teaching with it

A bronchoscopist should sign these off:

- **Subsegment positions, and all lengths and angles beyond the lobar bronchi**, are modelling choices. No source gives them.
- **Left B7 and B8**: the one published clock-position table appears to swap them. The model puts left B8 at about 11 o'clock and leaves out B7.
- **Lower-lobe a, b and c names** come from one fetal study, read as an extract.
- **Lymph node positions**. Only station 4R has a published distance from the carina. Clock positions are published for 4L, 4R and 7 from the right. The rest, and the vessel shapes on EBUS, are modelled.
- **Procedure numbers without a source**: seconds of suction, saline per mucus plug, seconds per denervation, safe distance to the oesophagus. The game marks these as its own choice.
- **Points where guidance differs**: adrenaline dose, stent surveillance, spigot removal, surgical staging after a negative EBUS.
- **Score weights** and the per-specimen yield estimate are design choices.
- **Thresholds** (lidocaine, clopidogrel, platelets, oxygen) differ between societies. Your local protocol comes first.

See `SOURCES.md` for every citation and how each was read.

## Credits

All code, artwork, cases and text were made for this project. Fonts: Atkinson Hyperlegible Next with a plain zero, plus a few characters from Source Sans 3 and Noto Sans JP, all under the SIL Open Font License (`src/fonts/OFL.txt`).
