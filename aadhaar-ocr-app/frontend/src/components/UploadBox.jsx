import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';

export default function UploadBox({ onFileReady, loading }) {
  const [preview, setPreview] = useState(null);
  const [fileName, setFileName] = useState('');

  const onDrop = useCallback(
    (acceptedFiles, rejectedFiles) => {
      if (rejectedFiles?.length) {
        onFileReady(null, 'Only JPG, PNG, or PDF files under 10MB are supported.');
        return;
      }
      const file = acceptedFiles[0];
      if (!file) return;

      setFileName(file.name);
      if (file.type.startsWith('image/')) {
        setPreview(URL.createObjectURL(file));
      } else {
        setPreview(null); // no inline preview for PDFs
      }
      onFileReady(file, null);
    },
    [onFileReady]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'application/pdf': ['.pdf'],
    },
    maxSize: 10 * 1024 * 1024,
    multiple: false,
    disabled: loading,
  });

  return (
    <div
      {...getRootProps()}
      className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition
        ${isDragActive ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-white'}
        ${loading ? 'opacity-60 cursor-not-allowed' : 'hover:border-brand-500 hover:bg-brand-50'}`}
    >
      <input {...getInputProps()} />
      {preview ? (
        <img src={preview} alt="Aadhaar preview" className="max-h-56 rounded-lg shadow mb-4" />
      ) : (
        <svg className="w-12 h-12 text-slate-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
        </svg>
      )}
      {fileName ? (
        <p className="text-sm font-medium text-slate-700">{fileName}</p>
      ) : (
        <>
          <p className="text-slate-600 font-medium">
            Drag & drop an Aadhaar card here, or click to browse
          </p>
          <p className="text-xs text-slate-400 mt-1">JPG, PNG, or PDF — up to 10MB</p>
        </>
      )}
      <p className="text-xs text-slate-400 mt-4">
        Your file is processed in memory and never saved to disk.
      </p>
    </div>
  );
}
