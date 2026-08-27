# Smart CV Builder

A free, private, frontend-only CV/resume builder. Enter your information once, pick a template, customize the design, and export a polished, print-ready PDF — all in your browser, with nothing ever sent to a server.

**Live demo flow:** open `index.html` → **Create my CV** → fill in the 12-step form → **Templates** tab → **Design** tab → **Download PDF**.

---

## Features

- **12-step guided editor** — Personal Info, Summary, Education, Experience, Internships, Skills, Projects, Certifications, Achievements, Languages, Interests, References. Each list section supports unlimited entries with Add / Delete / Move up / Move down.
- **Live A4 preview** — every keystroke updates the preview instantly, no refresh.
- **4 distinct templates** — Modern (sidebar), Executive (corporate header band), Minimal (single-column, ATS-friendly), Creative (colorful header + accent sidebar). Each is a genuinely different layout, not a recolor of the same one.
- **Design controls** — 9 named color presets plus a custom color picker, 8 font choices, font size, and spacing density.
- **CV options** — show/hide photo, icons, skill bars, references, and a dedicated ATS-Friendly Mode that strips color and iconography for parser-friendly output.
- **Section manager** — drag to reorder sections, or hide any section with one click.
- **Photo upload** — drag-and-drop or browse, JPG/PNG/WEBP, automatically resized so it never breaks a layout or bloats the PDF.
- **PDF export** — multi-page A4 PDF via `html2canvas` + `jsPDF`, sliced page-by-page so content isn't cut mid-section.
- **Print** — opens a clean print view using the same stylesheet (no app chrome on paper).
- **Autosave to localStorage** — refreshing the page never loses your work. Manual **Save**, **Clear all data** (with confirmation), and full **Export/Import as JSON** for backups or moving between browsers.
- **Sample/demo data** — one click loads a fully-populated example CV, clearly labeled "Sample data" throughout.
- **Dark mode** — affects the builder UI only; the CV itself always stays print-ready and light.
- **Responsive** — desktop two-pane layout collapses to a stacked, touch-friendly layout on mobile.
- **Privacy by design** — no backend, no network calls except two CDN script tags (`html2canvas`, `jsPDF`) and Google Fonts. Your CV data never leaves your device.

---

## Project structure

```text
smart-cv-builder/
├── index.html            Landing page + builder app shell (single HTML file, two views)
├── README.md              This file
├── css/
│   ├── style.css          Design tokens, layout, components, and all 4 CV template styles
│   └── responsive.css     Tablet/mobile breakpoints + print stylesheet
└── js/
    ├── utils.js           Small helpers: escaping, validation, image resize, toast, debounce…
    ├── cv-data.js         Data model, defaults, sample data, localStorage save/load
    ├── templates.js       Turns CV state into the HTML for each of the 4 templates
    ├── pdf.js             html2canvas + jsPDF export, and the Print flow
    └── app.js             Wires up the UI: steps, tabs, forms, preview, all button actions
```

There's no `templates/template-*.js` per file and no `assets/` folder — every template lives as one function inside `js/templates.js` (they share section renderers, so keeping them together avoids duplicated code), and the photo fallback avatar is drawn with CSS (initials in a circle) instead of a static placeholder image, so no default-avatar file is needed.

---

## How to run it

No build step, no Node.js, no server required.

1. Download/copy the `smart-cv-builder` folder.
2. Double-click `index.html` (or open it in any modern browser).
3. That's it — the app runs entirely client-side.

If you want to serve it (optional, e.g. for testing on another device on your network), any static file server works:

```bash
cd smart-cv-builder
python3 -m http.server 8000
# then open http://localhost:8000
```

---

## How the pieces fit together

- **State** lives in one JavaScript object (see `CVData.emptyState()` in `cv-data.js`) and is the single source of truth. Every form field is bound to it with a `data-path="personal.fullName"`-style attribute; a small generic get/set helper in `app.js` reads and writes that dot-path, so adding a new field rarely needs new JS.
- **Rendering** is one-directional: state → `Templates.render(state)` → the preview `<div>`'s `innerHTML`. Nothing reads from the DOM back into state except the form inputs themselves.
- **Every dynamic value is HTML-escaped** (`Utils.escapeHTML`) before being inserted, and multi-line fields go through `textToSafeHTML` / `linesToSafeList` — so pasted text can never break the layout or inject markup.

### Adding another template

1. In `js/templates.js`, write a new `renderYourTemplate(state)` function. Reuse the existing section renderers (`experienceSection`, `educationSection`, etc.) and the `orderedSections(state)` helper so it automatically respects section order/visibility.
2. Register it in the `TEMPLATES` object at the bottom of the file with a `name`, `description`, and `render` reference.
3. In `css/style.css`, add a `.cv--your-template { … }` block (and any child classes it needs) following the pattern of the existing four. Use the `--p` (primary) and `--s` (secondary) CSS variables already defined on `.cv` so it automatically supports the color picker.
4. Nothing else changes — the Templates tab grid, the thumbnail preview, and the PDF export all pick it up automatically.

### How PDF generation works

`pdf.js` renders the live preview element to a canvas with `html2canvas` at a capped pixel density (sharp text without stalling on very long CVs), then slices that canvas into A4-height chunks and writes each as a page with `jsPDF`. This avoids both a single squashed image and awkward blank trailing pages.

### How localStorage works

`cv-data.js` saves the entire state object as JSON under one key (`smartCvBuilder.data.v1`) on every change (debounced). On load, saved data is deep-merged onto a fresh default state, so adding new fields in a future update never breaks CVs saved with an older version. If the saved JSON is ever corrupted, it's discarded gracefully instead of crashing the app.

---

## Troubleshooting

- **PDF download does nothing / shows an error toast.** The PDF and canvas libraries load from a CDN (`cdnjs.cloudflare.com`) — check your internet connection. If you're opening the file from a very locked-down environment (no internet access at all), the Download PDF and Print buttons will not work since there's no local fallback for these libraries by design.
- **Fonts look like a generic sans-serif.** Google Fonts also loads from a CDN; without internet access the app falls back to your system's default sans-serif, which still looks clean but won't match the previewed font exactly.
- **"Please allow pop-ups to print your CV."** The Print button opens a new window to print a clean copy without app chrome — allow pop-ups for this page and click Print again.
- **My data disappeared.** Data is stored per-browser (localStorage), so it won't follow you between browsers or devices, and clearing your browser's site data will remove it. Use **Data → Export as JSON** regularly as a backup, especially before clearing browser data.
- **Import says the file couldn't be read.** Only JSON files exported from this app (or matching its structure) are supported.

---

## Deploying it

Since it's static files, it deploys anywhere that serves HTML: GitHub Pages, Netlify, Vercel, Cloudflare Pages, or any basic web host — just upload the `smart-cv-builder` folder as-is. No environment variables, build command, or database needed.

---

Your CV data stays on your device.
