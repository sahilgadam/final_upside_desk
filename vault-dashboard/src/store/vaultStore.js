import { create } from 'zustand';

const DOCS_URL = (() => {
  const raw = import.meta.env.VITE_DOCS_SERVICE_URL || 'http://localhost:4000';
  return raw.endsWith('/') ? raw.slice(0, -1) : raw;
})();

const useVaultStore = create((set, get) => ({
  isUnlocked: false,
  selectedDocumentId: null,
  lastOpenedDocumentId: null,
  chatHistory: [],
  documents: [],
  isUploading: false,
  isChatLoading: false,
  prefilledChatQuestion: null,
  docServiceUrl: DOCS_URL,
  showSensorDropdown: false,

  setUnlocked: (v) => set({ isUnlocked: v }),

  selectDocument: (id) =>
    set({
      selectedDocumentId: id,
      lastOpenedDocumentId: id,
      chatHistory: [],
    }),

  clearSelection: () => set({ selectedDocumentId: null, chatHistory: [] }),

  setDocuments: (docs) => set({ documents: docs }),

  addChatMessage: (msg) =>
    set((s) => ({ chatHistory: [...s.chatHistory, msg] })),

  setChatHistory: (h) => set({ chatHistory: h }),

  appendToLastModelMessage: (token) =>
    set((s) => {
      const next = [...s.chatHistory];
      const last = next[next.length - 1];
      if (last && last.role === 'model') {
        next[next.length - 1] = { ...last, content: last.content + token };
      }
      return { chatHistory: next };
    }),

  attachSourcesToLastModel: (sources) =>
    set((s) => {
      const next = [...s.chatHistory];
      const last = next[next.length - 1];
      if (last && last.role === 'model') {
        next[next.length - 1] = { ...last, sourcedChunks: sources };
      }
      return { chatHistory: next };
    }),

  setUploading: (v) => set({ isUploading: v }),
  setChatLoading: (v) => set({ isChatLoading: v }),

  setPrefilledQuestion: (q) => set({ prefilledChatQuestion: q }),
  consumePrefilledQuestion: () => {
    const q = get().prefilledChatQuestion;
    set({ prefilledChatQuestion: null });
    return q;
  },

  toggleSensorDropdown: () =>
    set((s) => ({ showSensorDropdown: !s.showSensorDropdown })),
  setSensorDropdown: (v) => set({ showSensorDropdown: v }),
}));

export default useVaultStore;
