import { useState } from 'react';
import UploadBox from './components/UploadBox';
import ResultForm from './components/ResultForm';

const EMPTY_FIELDS = {
  fullName: '',
  dob: '',
  guardianName: '',
  address: '',
  aadhaarNumber: '',
};

const API_BASE = import.meta.env.VITE_API_BASE || '';

export default function App() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fields, setFields] = useState(null);
  const [showRaw, setShowRaw] = useState(false);
  const [rawText, setRawText] = useState('');

  const handleFileReady = async (file, rejectionMessage) => {
    if (rejectionMessage) {
      setError(rejectionMessage);
      return;
    }
    if (!file) return;

    setLoading(true);
    setError(null);
    setFields(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_BASE}/api/extract`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Extraction failed');

      setFields({ ...EMPTY_FIELDS, ...data.fields });
      setRawText(data.rawText || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-brand-600 flex items-center justify-center text-white font-bold">
            A
          </div>
          <div>
            <h1 className="font-semibold text-slate-800">Aadhaar OCR Extractor</h1>
            <p className="text-xs text-slate-400">Upload, extract, verify — nothing is stored</p>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 grid md:grid-cols-2 gap-6">
        <section>
          <UploadBox onFileReady={handleFileReady} loading={loading} />

          {loading && (
            <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
              <svg className="animate-spin h-4 w-4 text-brand-500" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              Running OCR — this can take a few seconds…
            </div>
          )}

          {error && (
            <div className="mt-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </div>
          )}

          {rawText && (
            <div className="mt-4">
              <button
                onClick={() => setShowRaw((s) => !s)}
                className="text-xs text-slate-500 underline"
              >
                {showRaw ? 'Hide' : 'Show'} raw OCR text
              </button>
              {showRaw && (
                <pre className="mt-2 text-xs bg-slate-900 text-slate-100 rounded-lg p-3 overflow-auto max-h-64 whitespace-pre-wrap">
                  {rawText}
                </pre>
              )}
            </div>
          )}
        </section>

        <section>
          {fields ? (
            <ResultForm fields={fields} onChange={setFields} />
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 text-sm border border-dashed border-slate-200 rounded-xl p-8">
              Extracted fields will appear here after you upload a card.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
