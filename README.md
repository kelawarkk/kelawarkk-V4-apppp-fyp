# ReproScience AR

A WebAR prototype app for **Form 1 Science (KSSM), Chapter 4: Reproduction**. It runs in the phone's browser, so it doesn't need the Play Store or App Store, and students can add it to their home screen like a normal app.

## Features
| Feature | Where |
|---|---|
| Scan a printed card → a 3D model appears on it with labels and explanations (tap a part) | **Scan** button (centre of bottom bar) |
| AR Animation: camera view with an animated 3D sequence and step-by-step captions | **AR Animation** button on each subtopic |
| Play the animation directly on the scanned card | **Animation** chip after a card is found |
| Lessons for all 7 subtopics (4.1 – 4.7) | Subtopic → Learn |
| Interactive 3D viewer (rotate, zoom, labels, female/male switch for 4.2) | Subtopic → 3D Model |
| Quiz (5 questions per subtopic, feedback and explanations) | Subtopic → Quiz |
| Login / register / guest, with progress and quiz scores saved to a database | Login screen, Progress, Profile |
| Printable AR cards (PNG + A4 PDF) | **AR Cards** tab, `app/assets/cards/` |

## Folder structure
```
app/                      ← this is the website, upload this folder
  index.html
  css/style.css
  js/content.js           ← ALL lesson text, captions and quiz questions (edit here)
  js/models.js            ← 3D models + animations (three.js) and the Blender .glb loader
  js/scan.js              ← AR card tracking (MindAR)
  js/viewer.js            ← 3D viewer + AR animation camera view
  js/db.js                ← login + database (Firebase or local demo)
  js/firebase-config.js   ← paste your Firebase keys here
  js/app.js               ← screens and navigation
  assets/cards/           ← printable AR cards + PDF
  assets/targets/targets.mind  ← compiled image targets for the cards
  assets/models/          ← put your Blender .glb files here
  lib/                    ← three.js and MindAR (bundled, no internet needed)
tools/
  make_cards.py           ← regenerates cards, PDF and icons
  compile_targets.py      ← recompiles targets.mind from the cards
```

## 1. Run it on your laptop
The camera only works on `https://` or `localhost`.
```bash
cd app
python -m http.server 8000
```
Open http://localhost:8000. To test scanning on a laptop, open a card PNG on your phone screen and hold it up to the webcam.

## 2. Put it online for free (GitHub Pages) and open it on a phone
1. Create a new GitHub repository, e.g. `reproscience-ar`.
2. Upload the **contents of the `app` folder** to the root of the repository (`index.html` must be at the top level).
3. Go to Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)` → Save.
4. After about a minute the app is live at `https://<username>.github.io/reproscience-ar/`.
5. Open that link on a phone (Chrome on Android, Safari on iPhone) and allow camera access. Use **Add to Home Screen** to install it like an app. Tip: make a QR code of the link for your poster or presentation.

## 3. Database (login + progress)
- **Default: local demo mode.** With nothing set up, accounts, progress and scores are saved in the phone's browser. This is fine for a demo, but the data stays on that one device.
- **Online mode (Firebase, free Spark plan):**
  1. In https://console.firebase.google.com, create a project.
  2. Authentication → enable **Email/Password** and **Anonymous** (for guests).
  3. Firestore Database → Create database.
  4. Project settings → Add a Web app → copy the config into `app/js/firebase-config.js`.
  5. Authentication → Settings → Authorized domains → add `<username>.github.io`.
  6. Firestore → Rules → paste:
  ```
  rules_version = '2';
  service cloud.firestore {
    match /databases/{db}/documents {
      match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
      match /progress/{uid}/{document=**} { allow read, write: if request.auth != null && request.auth.uid == uid; }
    }
  }
  ```
  Data structure (notebook pages are in `progress/{uid}/notebook`): `users/{uid}` (name, email), `progress/{uid}` (topics map: viewed, explored, scanned, animWatched, bestScore, attempts) and `progress/{uid}/attempts` (quiz history).

## 4. Using your own Blender models
Each subtopic ships with a built-in 3D model made in code. To replace one with your own Blender model:
1. In Blender, give each object a clear name (e.g. `Ovary`, `Fallopian_tube`). That name becomes the tap label.
2. Optional: Object Properties → Custom Properties → add `info` (text). It is shown as the explanation when the part is tapped. Turn on *Include → Custom Properties* when exporting.
3. Optional: keyframe animations are exported too and play automatically.
4. File → Export → **glTF 2.0 (.glb)**. Save it in `app/assets/models/`, e.g. `flower.glb`.
5. In `js/content.js`, set it on the subtopic: `ar: { model: 'flower', glb: 'assets/models/flower.glb', ... }`.
   Add `pose: 'flat'` if the model should lie on the card instead of standing up.
Keep files small (under about 5 MB) and use few polygons, because phones need to load them quickly.

To play a real **video** (e.g. an animation rendered in Blender) in the AR Animation view instead of the 3D animation, put an `.mp4` in `assets/` and set `anim.video: 'assets/videos/fertilisation.mp4'`.

## 5. Changing the look
- **Colours and fonts:** follow the ReproScience Brand Guidelines. They live in the `:root` block at the top of `app/css/style.css` (Knowledge Navy `#25326B`, Life Orange `#F04D28`, Learning Cream `#F4EEE3`, white). Poppins is bundled in `app/fonts/`, so it works offline. Logo files are in `app/assets/brand/`.
- **3D lighting:** `addLights()` in `app/js/viewer.js`. **3D colours and shapes:** `app/js/models.js` (the `M()` material and each model's colours).

## 6. Changing content
Everything students read (lessons, captions, animation steps, quiz questions) is in `app/js/content.js`. Edit the text there, then re-upload. When you update the app, change `VERSION` in `app/sw.js` so phones download the new files.

## 7. New or redesigned AR cards
Edit `tools/make_cards.py` (or design your own card images in Canva or Figma, saved as `card-1.png` … `card-7.png` in `app/assets/cards/`), then rebuild the target file:
```bash
pip install playwright pillow && python -m playwright install chromium
python tools/make_cards.py app
python tools/compile_targets.py
```
Alternatively, use the online MindAR compiler (https://hiukim.github.io/mind-ar-js-doc/tools/compile), upload the 7 cards **in order**, and save the result as `app/assets/targets/targets.mind`.
Good cards have lots of detail and contrast and no large empty areas.

## Tech stack (for the methodology chapter)
- **WebAR / PWA**: HTML, CSS and JavaScript (ES modules), installable through `manifest.json` with an offline service worker
- **three.js r160**: 3D rendering, procedural models, animations, GLTF/GLB loading
- **MindAR 1.2.5**: natural-feature image tracking (marker-based AR) in the browser
- **Firebase Authentication + Cloud Firestore**: user accounts and learning progress (optional; localStorage fallback)
- **Blender → glTF 2.0**: pipeline for 3D assets
- **GitHub Pages**: free HTTPS hosting
