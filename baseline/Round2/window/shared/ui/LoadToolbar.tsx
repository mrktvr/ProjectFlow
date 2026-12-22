import type { RequestState } from '../types/asyncState';
import { RequestFeedback } from './RequestFeedback';

interface Props {
  load: RequestState;
  mutation: RequestState;
  onReload: (simulateError?: boolean) => void;
}

export function LoadToolbar({ load, mutation, onReload }: Props) {
  const busy = load.status === 'loading' || mutation.status === 'loading';
  return <div className="request-toolbar">
    <div className="toolbar-actions">
      <button className="button secondary" type="button" disabled={busy} onClick={() => onReload()}>
        {load.status === 'failed' ? 'Retry' : 'Reload data'}
      </button>
      <button className="button secondary" type="button" disabled={busy} onClick={() => onReload(true)}>
        Simulate API error
      </button>
    </div>
    <RequestFeedback request={load} subject="Data load" />
    {load.status === 'failed' && <p className="muted small">Previously loaded records are retained, if available. Retry to refresh and re-enable editing.</p>}
    <RequestFeedback request={mutation} subject="Save" />
  </div>;
}
