import type { RequestState } from '../types/asyncState';

export function RequestFeedback({ request, subject }: { request: RequestState; subject: string }) {
  if (request.status === 'idle') return null;
  if (request.status === 'failed') {
    return <div className="feedback error" role="alert"><strong>{subject} failed.</strong> {request.error}</div>;
  }
  return <div className={`feedback ${request.status === 'loading' ? 'loading' : 'success'}`} role="status">
    {request.status === 'loading' && <span className="spinner" aria-hidden="true" />}
    {request.status === 'loading' ? `${subject} in progress…` : `${subject} successful.`}
  </div>;
}
