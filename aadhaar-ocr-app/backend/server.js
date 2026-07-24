require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const sharp = require('sharp');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { createWorker } = require('tesseract.js');
const { extractFields } = require('./ocr/extractFields');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',');
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

// PRIVACY: memoryStorage means multer never writes the upload to disk.
// The file only ever exists as a Buffer in process memory.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, and PDF files are allowed'));
    }
    cb(null, true);
  },
});

app.post('/api/extract', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  // Any temp file we're forced to create (only for PDF->image conversion,
  // since pdf-poppler needs to shell out and write a file) is tracked here
  // and deleted in the `finally` block below, whether we succeed or fail.
  const tmpFiles = [];

  try {
    let imageBuffer;

    if (req.file.mimetype === 'application/pdf') {
      const pdfPoppler = require('pdf-poppler');
      const stamp = Date.now();
      const tmpPdfPath = path.join(os.tmpdir(), `aadhaar-${stamp}.pdf`);
      fs.writeFileSync(tmpPdfPath, req.file.buffer);
      tmpFiles.push(tmpPdfPath);

      const outPrefix = `aadhaar-${stamp}`;
      await pdfPoppler.convert(tmpPdfPath, {
        format: 'png',
        out_dir: os.tmpdir(),
        out_prefix: outPrefix,
        page: 1,
      });

      const generatedPath = path.join(os.tmpdir(), `${outPrefix}-1.png`);
      tmpFiles.push(generatedPath);
      imageBuffer = fs.readFileSync(generatedPath);
    } else {
      imageBuffer = req.file.buffer;
    }

    // Basic preprocessing to improve OCR accuracy on phone-camera scans:
    // upscale small images, convert to grayscale, normalize contrast, sharpen.
    const processedBuffer = await sharp(imageBuffer)
      .resize({ width: 1600, withoutEnlargement: false })
      .grayscale()
      .normalize()
      .sharpen()
      .toBuffer();

    const worker = await createWorker('eng');
    const {
      data: { text },
    } = await worker.recognize(processedBuffer);
    await worker.terminate();

    const fields = extractFields(text);

    res.json({ rawText: text, fields });
  } catch (err) {
    console.error('OCR extraction failed:', err.message);
    res.status(500).json({ error: 'OCR processing failed', details: err.message });
  } finally {
    // PRIVACY: clean up every temp file, success or failure. Nothing
    // from this request should still exist on disk once we respond.
    tmpFiles.forEach((f) => {
      try {
        fs.unlinkSync(f);
      } catch (e) {
        /* already gone or never created — fine */
      }
    });
    // req.file.buffer goes out of scope here and is garbage collected;
    // we never wrote the original upload to disk at all.
  }
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Multer/file-filter errors land here with a clean 400 instead of a 500 stack trace
app.use((err, req, res, next) => {
  if (err) return res.status(400).json({ error: err.message });
  next();
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Aadhaar OCR backend running on port ${PORT}`));
