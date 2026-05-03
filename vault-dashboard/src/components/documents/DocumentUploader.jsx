import React, { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, FileText, X } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import useDocumentVault from '../../hooks/useDocumentVault';
import useVaultStore from '../../store/vaultStore';

const ACCEPTED = {
  'application/pdf': ['.pdf'],
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
  'image/tiff': ['.tif', '.tiff'],
  'text/plain': ['.txt'],
  'text/markdown': ['.md'],
};

const STAGES = [
  'Uploading…',
  'Extracting text…',
  'Generating embeddings…',
  'Ready',
];

const DocumentUploader = React.forwardRef(function DocumentUploader(_, dropzoneRef) {
  const { uploadDocument, pollUntilReady } = useDocumentVault();
  const isUploading = useVaultStore((s) => s.isUploading);

  const [pendingFile, setPendingFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState(null);

  const onDrop = (accepted) => {
    if (accepted[0]) {
      setPendingFile(accepted[0]);
      setError(null);
    }
  };

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    maxFiles: 1,
    noClick: !!pendingFile,
  });

  // Allow parent (QuickActions) to focus the dropzone via the forwarded ref
  React.useImperativeHandle(dropzoneRef, () => ({
    focus: () => open(),
  }));

  const reset = () => {
    setPendingFile(null);
    setProgress(0);
    setStage(0);
    setError(null);
  };

  const startUpload = async () => {
    if (!pendingFile) return;
    setError(null);
    setStage(0);
    try {
      const res = await uploadDocument(pendingFile, {
        onProgress: (p) => {
          setProgress(p);
          if (p >= 100) setStage(1);
        },
      });
      if (res?.documentId) {
        setStage(2);
        await pollUntilReady(res.documentId);
        setStage(3);
        setTimeout(reset, 800);
      } else {
        reset();
      }
    } catch (err) {
      setError(err.message || 'Upload failed');
    }
  };

  return (
    <GlassCard style={{ padding: 16 }}>
      <div className="vd-label" style={{ marginBottom: 10 }}>UPLOAD</div>

      {!pendingFile ? (
        <div
          {...getRootProps({
            className: `vd-dropzone${isDragActive ? ' vd-active' : ''}`,
          })}
        >
          <input {...getInputProps()} />
          <UploadCloud size={28} color="#6ee7b7" strokeWidth={1.4} />
          <div className="vd-dropzone-title">Drop files here to store in vault</div>
          <div className="vd-dropzone-sub">PDF · PNG · JPG · WEBP · TXT · MD</div>
          <span className="vd-dropzone-scan" />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="vd-upload-row">
            <FileText size={18} color="#93c5fd" />
            <span className="vd-upload-name">{pendingFile.name}</span>
            <span className="vd-upload-size">
              {(pendingFile.size / 1024).toFixed(1)} KB
            </span>
            {!isUploading && (
              <button
                type="button"
                className="vd-icon-button"
                onClick={reset}
                title="Cancel"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {isUploading || progress > 0 ? (
            <>
              <div className="vd-progress-track">
                <div
                  className="vd-progress-bar"
                  style={{ width: `${stage === 3 ? 100 : Math.max(progress, stage * 33)}%` }}
                />
              </div>
              <div className="vd-label vd-mono" style={{ fontSize: 11 }}>
                {STAGES[Math.min(stage, STAGES.length - 1)]}
              </div>
            </>
          ) : (
            <button
              type="button"
              className="vd-mini-button"
              onClick={startUpload}
              disabled={isUploading}
            >
              Upload to Vault
            </button>
          )}

          {error && (
            <div style={{ color: 'var(--vd-red)', fontSize: 12 }}>{error}</div>
          )}
        </div>
      )}
    </GlassCard>
  );
});

export default DocumentUploader;
