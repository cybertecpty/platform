import {
  patchState,
  signalStoreFeature,
  withComputed,
  withMethods,
  withState
} from '@ngrx/signals';

export interface AsyncRequestState {
  readonly status: AsyncRequestStatus;
}

export type AsyncRequestStatus = 'idle' | 'pending' | 'fulfilled' | { error: string };

export const initialAsyncRequestState: AsyncRequestState = {
  status: 'idle'
};

const errorOf = (status: AsyncRequestStatus): string | null =>
  typeof status === 'object' ? status.error : null;

/**
 * A feature that tracks the lifecycle of an async request in a signal store.
 *
 * Adds a `status` state field (`idle`, `pending`, `fulfilled` or `{ error }`), the derived
 * `error`, `isError`, `isIdle`, `isPending` and `isFulfilled`, and the `setStatus` and `reset`
 * methods.
 */
export function withAsyncRequest() {
  return signalStoreFeature(
    withState(initialAsyncRequestState),
    withComputed(({ status }) => ({
      error: () => errorOf(status()),
      isError: () => errorOf(status()) !== null,
      isIdle: () => status() === 'idle',
      isPending: () => status() === 'pending',
      isFulfilled: () => status() === 'fulfilled'
    })),
    withMethods(store => ({
      /**
       * Resets the async request state to its initial value
       */
      reset() {
        patchState(store, () => ({ ...initialAsyncRequestState }));
      },
      /**
       * Updates the async request status
       */
      setStatus(status: AsyncRequestStatus) {
        patchState(store, () => ({ status }));
      }
    }))
  );
}
