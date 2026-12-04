import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';

export default function AddBillPhotoDialog({ open, onOpenChange, rows = [], queue, vehicles = [] }) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="flex max-h-[calc(100vh-48px)] max-w-[720px] flex-col overflow-hidden border-[var(--rd-line)] bg-[var(--rd-card)] p-0">
      <DialogHeader><DialogTitle>Add bill photo</DialogTitle><DialogDescription>Choose photos and optionally select a truck for each. Uploads continue if you close this window.</DialogDescription></DialogHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-4">
        <button type="button" className={`bp-drop${dragging ? ' bp-drop--active' : ''}`} onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e) => { e.preventDefault(); setDragging(false); queue?.add(Array.from(e.dataTransfer.files)); }}>
          <Camera size={24} aria-hidden="true" /> Drop a bill photo or click to choose <span>JPG, PNG or WebP</span>
        </button>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Bill photo" className="sr-only" onChange={(e) => { queue?.add(Array.from(e.target.files)); e.target.value = ''; }} />
        {rows.map((row) => <div key={row.id} className="flex flex-wrap items-center gap-3 rounded border border-[var(--rd-line)] p-2 text-[var(--rd-ink)]">
          <Photo file={row.file} /><span>{row.name}</span><span>{row.status}{row.error ? `: ${row.error}` : ''}</span>
          <label>Truck (optional) <input list={`trucks-${row.id}`} value={row.truck} disabled={row.started} onChange={(e) => queue.setTruck(row.id, e.target.value)} className="bp-select" placeholder="Search trucks" /></label>
          <datalist id={`trucks-${row.id}`}>{vehicles.map((v) => <option key={v._id} value={v.registrationNumber} />)}</datalist>
          {row.status === 'failed' && row.hash && <Button size="sm" variant="outline" onClick={() => queue.retry(row.id)}>Retry</Button>}
          {!['sending', 'sent'].includes(row.status) && <button type="button" onClick={() => queue.remove(row.id)} aria-label={`Remove ${row.name}`}>Remove</button>}
        </div>)}
      </div>
      <div className="bp-dialog-foot"><Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button><Button size="sm" disabled={!rows.some((r) => r.status === 'queued')} onClick={() => queue.start()}>Upload</Button></div>
    </DialogContent>
  </Dialog>;
}

export function Photo({ file }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file || !URL.createObjectURL) return undefined;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? <img src={url} alt="Bill thumbnail" className="h-12 w-12 object-cover" /> : null;
}
