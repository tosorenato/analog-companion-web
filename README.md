# Analog Companion (web app)

The iPhone app of the `analog-companion` project as a free web app (PWA): field
calculators (format, film, camera, lens, holder or roll, bellows, filters,
exposure, reciprocity per film model, depth of field), timer, the log of every
sheet and roll with photo and GPS, sessions, lab guides as PDF, gear, film stock,
lists and settings. English and Portuguese.

- No build step: plain ES modules + Preact/htm (`vendor/`, MIT).
- Data lives on the device (IndexedDB); export/restore as a `.zip`.
- Works offline once opened (service worker `sw.js`); installable from Safari:
  Share › Add to Home Screen.
- Calculation engine `js/core.js` is a port of the Swift package AnalogCore;
  `data/*.json` are copies of AnalogCore's resources.

Run locally: `python3 -m http.server 8080` in this folder, then open http://localhost:8080.
Tests: `npm test` (Node 20+).
