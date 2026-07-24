# Aadhaar OCR Extractor

Upload a photo or PDF of an Aadhaar card, run OCR on it, and get an editable
form with Name, DOB, Father/Husband/Guardian Name, Address, and Aadhaar
Number pulled out automatically.

**Privacy by design:** the uploaded file is never written to a permanent
location. It's held in memory (a `Buffer`) for the duration of one request,
and the only disk writes that ever happen (temporary PDF→image conversion)
are deleted in a `finally` block immediately after OCR runs — success or
failure. Nothing about the upload persists after the response is sent.

---

## 1. Tech stack

- **Frontend:** React (Vite) + Tailwind CSS + `react-dropzone`
- **Backend:** Node.js + Express
- **OCR engine:** `tesseract.js` running server-side, with `sharp` for
  image preprocessing (grayscale, normalize, sharpen) to improve accuracy
  on phone-camera photos
- **PDF support:** `pdf-poppler` converts page 1 of an uploaded PDF to a
  PNG in a temp file before OCR, then deletes it

> Server-side OCR was chosen over pure client-side Tesseract.js so PDFs
> can be handled uniformly and so the app can later be swapped to Google
> Cloud Vision / AWS Textract by only touching `server.js` — the regex
> extraction layer doesn't care where the raw text came from.

---

## 2. Project structure

```
aadhaar-ocr-app/
├── backend/
│   ├── server.js              # Express app, upload handling, OCR pipeline
│   ├── ocr/extractFields.js   # All regex/heuristic field extraction, unit-testable
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── components/UploadBox.jsx
    │   ├── components/ResultForm.jsx
    │   ├── main.jsx
    │   └── index.css
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── package.json
    └── .env.example
```

---

## 3. Extracted fields & the exact regex used

All of this lives in `backend/ocr/extractFields.js`.

| Field | Approach | Regex |
|---|---|---|
| Aadhaar Number | 12 digits printed as 4-4-4, formatted to `XXXX-XXXX-XXXX` | `/\b(\d{4})\s?(\d{4})\s?(\d{4})\b/` |
| Date of Birth | Tries labeled DOB, then "Year of Birth", then any bare date | `/(?:DOB\|D\.O\.B\|Date of Birth)\s*[:\-]?\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4})/i` then `/(?:Year of Birth\|YOB)\s*[:\-]?\s*(\d{4})/i` then `/\b(\d{2}\/\d{2}\/\d{4})\b/` |
| Father/Husband/Guardian Name | Looks for the S/O, D/O, W/O, C/O prefix Aadhaar prints on the address block | `/(?:S\/O\|D\/O\|W\/O\|C\/O\|Son of\|Daughter of\|Wife of)\s*[:\-]?\s*([A-Za-z][A-Za-z\s.]{2,50})/i` |
| Address | Grabs text between the word "Address" and the trailing 6-digit PIN code | `/Address\s*[:\-]?\s*([\s\S]{5,300}?)(\d{6})/i` (falls back to the ~150 chars before a bare PIN if the label wasn't OCR'd cleanly) |
| Full Name | **Heuristic, not a strict regex** — Aadhaar cards don't print a "Name:" label, so we scan line-by-line and skip known boilerplate (Government of India, UIDAI, Male/Female, DOB, Address, guardian lines, the Aadhaar number itself), returning the first short line of 2–5 alphabetic words that's left | see `extractName()` |

Because name detection in particular is a best-effort heuristic, **every
field is editable in the UI** and fields the parser couldn't find are
highlighted in amber so the user notices and fills them in by hand.

---

## 4. Local setup

### Prerequisites
- Node.js 18+
- **Poppler** installed on the system (needed for PDF uploads — image
  uploads work without it):
  - macOS: `brew install poppler`
  - Ubuntu/Debian: `sudo apt-get install -y poppler-utils`
  - Windows: install poppler and add its `bin` folder to PATH

### Backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev        # or: npm start
```

Backend runs on **http://localhost:5000**.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env    # leave VITE_API_BASE blank for local dev
npm run dev
```

Frontend runs on **http://localhost:5173** and proxies `/api/*` calls to
the backend automatically (see `vite.config.js`).

Open http://localhost:5173, drop in a card image or PDF, and the
extracted fields will appear on the right, editable, within a few
seconds.

---

## 5. Hosting it

This is a standard two-service app — any host that runs a Node process
plus a static frontend works.

**Backend** (Render, Railway, Fly.io, an EC2/VPS box, etc.):
1. Deploy the `backend/` folder as a Node web service (`npm install && npm start`).
2. Make sure `poppler-utils` is available in that environment — on
   Debian/Ubuntu-based containers add `apt-get install -y poppler-utils`
   to your build step; Render/Railway both support a build command for this.
3. Set `CORS_ORIGIN` to your deployed frontend's URL.

**Frontend** (Vercel, Netlify, Cloudflare Pages, or served as static
files from any web server):
1. Set `VITE_API_BASE` to your deployed backend's URL (e.g.
   `https://your-backend.onrender.com`).
2. `npm run build` produces a static `dist/` folder — deploy that.

Since nothing is stored server-side, there's no database and no
persistent volume to provision — the backend is stateless and can be
scaled horizontally with zero coordination between instances.

---

## 6. Notes & limitations

- OCR accuracy depends heavily on photo quality — good lighting, a flat
  card, and minimal glare make a real difference. Encourage users to
  retake photos that look blurry.
- Name extraction is heuristic, not a guaranteed regex match — always
  review it in the editable form.
- This build uses `tesseract.js` (free, no API key) for OCR. For higher
  accuracy on real-world Aadhaar scans, you can swap the OCR call in
  `server.js` for Google Cloud Vision or AWS Textract — the rest of the
  pipeline (preprocessing, regex extraction, editable form) doesn't need
  to change.
- Aadhaar numbers and personal ID data are sensitive — if you deploy this
  for real use, put it behind HTTPS at minimum, and review India's DPDP
  Act obligations for handling this kind of personal data even
  in-memory-only.
