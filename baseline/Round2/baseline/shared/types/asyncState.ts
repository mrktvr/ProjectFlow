export type RequestState = {
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
};

export function idleRequest(): RequestState {
  return { status: 'idle', error: null };
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected API error.';
}
