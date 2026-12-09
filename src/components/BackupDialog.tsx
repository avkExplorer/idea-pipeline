import { useEffect, useRef, useState } from 'react';
import { exportBoard, importBoard, toast } from '../store';

export default function BackupDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal();
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportBoard());
      setMessage('Board copied as JSON.');
    } catch {
      setText(exportBoard());
      setMessage('Copying was blocked. Select the text below and copy it.');
    }
  };

  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportBoard()], { type: 'application/json' }));
    a.download = `idea-pipeline-${new Date().toLocaleDateString('en-CA')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const restore = (source: string) => {
    try {
      const n = importBoard(source);
      toast(`Restored ${n} idea${n === 1 ? '' : 's'}`);
      onClose();
    } catch {
      setMessage('That is not an Idea Pipeline backup. Paste the whole JSON file, from the first { to the last }.');
    }
  };

  return (
    <dialog ref={ref} className="modal" onClose={onClose}>
      <h2>Backup and restore</h2>
      <p>Copy or download your whole board as JSON, or restore one. Restoring merges by idea and keeps the newer copy of each.</p>
      <div className="row">
        <button className="btn" onClick={() => void copy()}>Copy JSON</button>
        <button className="btn" onClick={download}>Download .json</button>
        <label className="btn file">Restore from file
          <input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then(restore); e.target.value = ''; }} />
        </label>
      </div>
      <textarea className="in code" aria-label="Board JSON" placeholder="Or paste a backup here and press Restore" value={text} onChange={(e) => setText(e.target.value)} />
      <p className="msg" role="status">{message}</p>
      <div className="row end">
        <button className="btn" disabled={!text.trim()} onClick={() => restore(text)}>Restore pasted JSON</button>
        <button className="btn pri" onClick={onClose}>Done</button>
      </div>
    </dialog>
  );
}
