/**
 * extractFields.js
 * Pure text-processing module — takes raw OCR text and pulls out the
 * fields we care about using regex + light heuristics.
 * No file I/O here, no state — easy to unit test on its own.
 */

function cleanLines(text) {
  return text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * Aadhaar number: always 12 digits, printed as 4-4-4 with a space or
 * no separator at all depending on scan quality.
 * Regex: \b(\d{4})\s?(\d{4})\s?(\d{4})\b
 */
function extractAadhaarNumber(text) {
  const match = text.match(/\b(\d{4})\s?(\d{4})\s?(\d{4})\b/);
  if (!match) return '';
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/**
 * DOB: covers "DOB: 01/01/1990", "Date of Birth : 01-01-1990",
 * and the older "Year of Birth: 1990" format.
 * Regexes (tried in order):
 *   /(?:DOB|D\.O\.B|Date of Birth)\s*[:\-]?\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4})/i
 *   /(?:Year of Birth|YOB)\s*[:\-]?\s*(\d{4})/i
 *   /\b(\d{2}\/\d{2}\/\d{4})\b/   (fallback: any date-shaped token)
 */
function extractDOB(text) {
  const patterns = [
    /(?:DOB|D\.O\.B|Date of Birth)\s*[:\-]?\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4})/i,
    /(?:Year of Birth|YOB)\s*[:\-]?\s*(\d{4})/i,
    /\b(\d{2}\/\d{2}\/\d{4})\b/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1];
  }
  return '';
}

/**
 * Father / Husband / Guardian name.
 * Regex: /(?:S\/O|D\/O|W\/O|C\/O|Son of|Daughter of|Wife of)\s*[:\-]?\s*([A-Za-z][A-Za-z\s.]{2,50})/i
 */
function extractGuardianName(text) {
  const m = text.match(
    /(?:S\/O|D\/O|W\/O|C\/O|Son of|Daughter of|Wife of)\s*[:\-]?\s*([A-Za-z][A-Za-z\s.]{2,50})/i
  );
  if (m) return m[1].trim().replace(/\s+/g, ' ');
  return '';
}

/**
 * Address: grabs everything from the word "Address" up to (and
 * including) the first 6-digit PIN code. Falls back to grabbing the
 * ~150 characters before a bare PIN code if the "Address" label
 * itself wasn't picked up cleanly by OCR.
 * Regex: /Address\s*[:\-]?\s*([\s\S]{5,300}?)(\d{6})/i
 */
function extractAddress(text) {
  const m = text.match(/Address\s*[:\-]?\s*([\s\S]{5,300}?)(\d{6})/i);
  if (m) {
    return (m[1] + m[2])
      .replace(/\n/g, ', ')
      .replace(/\s*,\s*/g, ', ')
      .replace(/,\s*,/g, ',')
      .trim();
  }
  const pinMatch = text.match(/\b\d{6}\b/);
  if (pinMatch) {
    const pinIdx = pinMatch.index;
    return text
      .substring(Math.max(0, pinIdx - 150), pinIdx + 6)
      .replace(/\n/g, ', ')
      .trim();
  }
  return '';
}

/**
 * Name extraction is the least reliable part of Aadhaar OCR — there's
 * no consistent label ("Name:") printed on the card, so we fall back
 * to a heuristic: scan line-by-line, skip known boilerplate
 * (Government of India, UIDAI, Male/Female, DOB, Address, guardian
 * lines, the Aadhaar number itself), and return the first short,
 * mostly-alphabetic line left. This is why the UI makes every field
 * editable — always double-check this one against the card.
 */
function extractName(text) {
  const lines = cleanLines(text);
  const stopWords =
    /government|india|aadhaar|uidai|male|female|dob|date of birth|year of birth|address|unique identification/i;
  const guardianLineRegex = /S\/O|D\/O|W\/O|C\/O|Son of|Daughter of|Wife of/i;

  for (const line of lines) {
    if (stopWords.test(line)) continue;
    if (guardianLineRegex.test(line)) continue;
    if (/\d{4}\s?\d{4}\s?\d{4}/.test(line)) continue;
    if (/^\d+$/.test(line)) continue;
    if (/^[A-Za-z][A-Za-z.\s]{2,50}$/.test(line) && line.split(' ').length <= 5) {
      return line.trim();
    }
  }
  return '';
}

function extractFields(rawText) {
  return {
    fullName: extractName(rawText),
    dob: extractDOB(rawText),
    guardianName: extractGuardianName(rawText),
    address: extractAddress(rawText),
    aadhaarNumber: extractAadhaarNumber(rawText),
  };
}

module.exports = {
  extractFields,
  extractName,
  extractDOB,
  extractGuardianName,
  extractAddress,
  extractAadhaarNumber,
};
