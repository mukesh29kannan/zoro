'use client';
import { useState } from 'react';
import { ArrowDownToLine, RefreshCw } from 'lucide-react';
import { downloadText, serializeBackup } from '@/lib/backup';
import { protectedStorageText, readPersistedStore, readStorageState } from '../../packages/form-core/browser-storage';
import { recoverSessionStore } from '@/lib/session-memory';

export default function AppError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [message, setMessage] = useState('');
  function exportSavedRecords() {
    try {
      let text: string;
      const memory = recoverSessionStore();
      if (memory) text = serializeBackup(memory);
      else {
        const state = readStorageState(localStorage);
        try { text = serializeBackup(readPersistedStore(state)); }
        catch { text = protectedStorageText(state) ?? ''; }
      }
      if (!text) { setMessage('No saved records were found in this browser.'); return; }
      downloadText(text, 'form-recovery.json');
      setMessage('Your saved records have been exported.');
    } catch { setMessage('This browser could not access saved records. Try reopening FORM in the same browser.'); }
  }
  return <main className="app-error-screen"><section className="panel"><div className="eyebrow">YOUR TRAINING SPACE</div><h1>Let’s get you back.</h1><p>FORM couldn’t open this screen. Try again, or export your saved records before reopening the app.</p><div className="transfer-actions"><button type="button" className="primary" onClick={retry}><RefreshCw size={18} />Try again</button><button type="button" className="secondary" onClick={exportSavedRecords}><ArrowDownToLine size={18} />Export saved records</button></div>{message && <p role="status">{message}</p>}</section></main>;
}
