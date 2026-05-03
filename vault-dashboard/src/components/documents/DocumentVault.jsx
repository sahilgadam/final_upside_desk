import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import TypewriterText from '../ui/TypewriterText';
import DocumentUploader from './DocumentUploader';
import DocumentList from './DocumentList';
import DocumentViewer from './DocumentViewer';
import DocumentChat from './DocumentChat';
import useVaultStore from '../../store/vaultStore';

const DocumentVault = forwardRef(function DocumentVault(_, fwdRef) {
  const selectedDocumentId = useVaultStore((s) => s.selectedDocumentId);
  const containerRef = useRef(null);
  const uploaderRef = useRef(null);

  useImperativeHandle(fwdRef, () => ({
    scrollIntoView: (opts = { behavior: 'smooth', block: 'start' }) =>
      containerRef.current?.scrollIntoView(opts),
    focusDropzone: () => uploaderRef.current?.focus(),
  }));

  return (
    <section ref={containerRef} className="vd-zone-docs">
      <div className="vd-section-label">
        <TypewriterText text="DOCUMENT VAULT" speed={45} />
      </div>

      <DocumentUploader ref={uploaderRef} />

      <DocumentList />

      {selectedDocumentId && (
        <div className="vd-split-pane" style={{ marginTop: 8 }}>
          <DocumentViewer />
          <DocumentChat />
        </div>
      )}
    </section>
  );
});

export default DocumentVault;
