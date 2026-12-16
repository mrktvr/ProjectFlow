import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Trash2, X } from 'lucide-react';

interface EditorProps {
  item: 'project' | 'task';
  name?: string;
  children: ReactNode;
  onSave: () => Promise<unknown>;
  onRemove?: () => Promise<unknown>;
  deletionGuard?: string;
  close: () => void;
}
export function Editor({ item, name, children, onSave, onRemove, deletionGuard, close }: EditorProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector('input')?.focus();
    return () => dialog.close();
  }, []);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (confirm && onRemove) await onRemove();
      else await onSave();
      close();
    } catch (e) {
      setError(typeof e === 'string' ? e : 'Could not save. Please try again.');
      setBusy(false);
    }
  };
  return (
    <dialog
      ref={ref}
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="row">
          <h2 id="editor-title">
            {confirm ? 'Delete' : onRemove ? 'Edit' : 'New'} {item}
            {confirm ? '?' : ''}
          </h2>
          <button type="button" className="icon" onClick={close} aria-label="Close" disabled={busy}>
            <X />
          </button>
        </div>
        {confirm ? (
          <p>“{name}” will be removed from this browser. This cannot be undone.</p>
        ) : (
          <fieldset disabled={busy}>{children}</fieldset>
        )}
        {error && (
          <p role="alert" className="warning">
            {error}
          </p>
        )}
        {!confirm && deletionGuard && <small>{deletionGuard}</small>}
        <div className="form-foot">
          {!confirm && onRemove && (
            <button
              type="button"
              className="remove"
              disabled={busy || !!deletionGuard}
              onClick={() => {
                setConfirm(true);
                setError('');
              }}
            >
              <Trash2 />
              Delete {item}
            </button>
          )}
          <button
            type="button"
            className="neutral"
            disabled={busy}
            onClick={() => {
              if (confirm) {
                setConfirm(false);
                setError('');
              } else close();
            }}
          >
            Cancel
          </button>
          <button
            key={confirm ? 'delete' : 'save'}
            className={confirm ? 'primary danger' : 'primary'}
            type="submit"
            disabled={busy}
          >
            {busy
              ? 'Saving…'
              : confirm
                ? 'Delete permanently'
                : onRemove
                  ? 'Save changes'
                  : 'Create ' + item}
          </button>
        </div>
      </form>
    </dialog>
  );
}
