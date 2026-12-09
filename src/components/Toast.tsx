import { useEffect, useRef } from 'react';
import { useStore } from '../store';

export default function Toast() {
  const toast = useStore((s) => s.toast);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    // Re-shown each time so it sits above an open drawer.
    if (el.matches(':popover-open')) el.hidePopover();
    if (!toast) return;
    el.showPopover();
    const t = window.setTimeout(() => useStore.setState({ toast: null }), toast.undo ? 6000 : 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  return (
    <div ref={ref} {...{ popover: 'manual' }} className="toast" role="status">
      <span>{toast?.message}</span>
      {toast?.undo && <button onClick={() => { toast.undo!(); useStore.setState({ toast: null }); }}>Undo</button>}
    </div>
  );
}
