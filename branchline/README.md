# Branchline

A browser game for learning bronchial anatomy and Kurimoto's bronchial branch tracing (枝読み, *edayomi*).

Read a synthetic chest CT, pick the branch at every split, turn the CT to match the scope, drive to the lesion, find it with radial ultrasound, sample it, and see where the points went.

**For education only.** The patients are invented and the airway is a model. Do not use it to plan or guide care. Published trials of video games have not shown better bronchoscopy skill.

## What is in it

- **Six cases**, right and left, upper to basal, each with a pre-procedure decision, CT tracing, driving, radial EBUS, sampling and review.
- **Airway inspection**: 18 segments, scored on segments seen, steps in order, and time.
- **Orifice drill**: ten random openings with the scope rolled at random.
- **Guided** and **Unassisted** play.
- **English and Indonesian**, switchable at any moment. Indonesian terms follow the PDPI glossary.
- **Light and dark mode**, with contrast checked by a test.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Go in, pull back | W, S | Slide the insertion tube with the right thumb |
| Turn the scope | A, D or left, right | Slide the control head sideways with the left thumb |
| Bend the tip | Up, down | Slide the lever up or down with the left thumb |
| Suction | Hold Space | Hold Suction |
| Lidocaine, oxygen, hint, names | L, O, H, N | Buttons |
| CT slices, openings, choose | W and S, A and D, Enter | Slide bar, tap the lumen |

The screen switches between the two as soon as you use the other one. Settings can fix it, and can flip the lever so that down bends the tip up, as on most scopes.

## Run it

```
npm install      # once, for the bundler
npm start        # http://localhost:8080, straight from src/
npm test         # anatomy, playability, language and contrast checks
npm run build    # packs src/ into index.html
```

## Put it online

The whole game is one file, `index.html`, built from `src/`.

**GitHub Pages**: put `index.html` at the top of a public repository, open **Settings**, **Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

**Cloudflare**: in **Workers & Pages** choose **Create application** and pick the repository. Name the Worker `branchline`, leave the build command empty and use `npx wrangler deploy` as the deploy command. `.assetsignore` keeps everything except `index.html` off the site.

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
| `src/js/cases.js`, `sources.js` | Case content and citations, in both languages |
| `src/js/i18n.js`, `prefs.js` | Language, colour mode, input and settings |
| `tools/bundle.mjs` | Packs everything into `index.html` |

To add a case, copy an entry in `cases.js` and set `target` to any branch id, such as `RB3aiiβ`. Write each text as `L('English', 'Indonesia')`.

## Please check before teaching with it

A bronchoscopist should sign these off:

- **Subsegment positions, and all lengths and angles beyond the lobar bronchi**, are modelling choices. No source gives them.
- **Left B7 and B8**: the one published clock-position table appears to swap them. The model puts left B8 at about 11 o'clock and leaves out B7.
- **Lower-lobe a, b and c names** come from one fetal study, read as an extract.
- **Score weights** and the per-specimen yield estimate are design choices.
- **Thresholds** (lidocaine, clopidogrel, platelets, oxygen) differ between societies. Your local protocol comes first.

See `SOURCES.md` for every citation and how each was read.

## Credits

All code, artwork, cases and text were made for this project. Font: M PLUS Rounded 1c, SIL Open Font License (`src/fonts/OFL.txt`).
