import {
  db,
  auth,
  googleProvider,
  OperationType,
  handleFirestoreError as baseHandleFirestoreError,
  testConnection,
  isCloudUserVerified,
  signInWithGooglePopup,
  signInWithEmailPassword,
  signOutFirebase,
} from '../lib/firebase';
import type { FirestoreErrorInfo } from '../lib/firebase';

export {
  db,
  auth,
  googleProvider,
  OperationType,
  testConnection,
  isCloudUserVerified,
  signInWithGooglePopup,
  signInWithEmailPassword,
  signOutFirebase,
};
export type { FirestoreErrorInfo };

/**
 * Typed as `never` to match the user's attached firestoreStorage.ts contract
 * while delegating error reporting to Al-Bunyan's existing /src/lib/firebase.ts.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  baseHandleFirestoreError(error, operationType, path);
  throw error instanceof Error ? error : new Error(String(error));
}
