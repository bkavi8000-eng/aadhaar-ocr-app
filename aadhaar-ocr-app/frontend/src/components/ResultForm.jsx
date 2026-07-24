import { useState, useEffect } from 'react';

const FIELD_CONFIG = [
  { key: 'fullName', label: 'Full Name' },
  { key: 'dob', label: 'Date of Birth' },
  { key: 'guardianName', label: 'Father / Husband / Guardian Name' },
  { key: 'address', label: 'Address' },
  { key: 'aadhaarNumber', label: 'Aadhaar Number' },
];

export default function ResultForm({ fields, onChange }) {
  const [values, setValues] = useState(fields);

  useEffect(() => setValues(fields), [fields]);

  const handleChange = (key, value) => {
    const updated = { ...values, [key]: value };
    setValues(updated);
    onChange(updated);
  };

  const copyAll = async () => {
    const text = FIELD_CONFIG.map((f) => `${f.label}: ${values[f.key] || '—'}`).join('\n');
    await navigator.clipboard.writeText(text);
  };

  return (
    <div className="bg-white rounded-xl shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-800">Extracted Details</h2>
        <button
          onClick={copyAll}
          className="text-sm text-brand-600 hover:text-brand-700 font-medium"
        >
          Copy all
        </button>
      </div>

      <div className="space-y-4">
        {FIELD_CONFIG.map(({ key, label }) => {
          const isMissing = !values[key];
          return (
            <div key={key}>
              <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
              {key === 'address' ? (
                <textarea
                  value={values[key] || ''}
                  onChange={(e) => handleChange(key, e.target.value)}
                  rows={3}
                  className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500
                    ${isMissing ? 'border-amber-300 bg-amber-50' : 'border-slate-200'}`}
                />
              ) : (
                <input
                  type="text"
                  value={values[key] || ''}
                  onChange={(e) => handleChange(key, e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500
                    ${isMissing ? 'border-amber-300 bg-amber-50' : 'border-slate-200'}`}
                />
              )}
              {isMissing && (
                <p className="text-xs text-amber-600 mt-1">
                  Couldn't detect this field automatically — please fill it in.
                </p>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-slate-400 mt-5">
        OCR isn't perfect — always verify every field against the original card before using it downstream.
      </p>
    </div>
  );
}
