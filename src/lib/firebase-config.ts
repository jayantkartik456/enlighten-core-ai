/**
 * Firebase Web Push configuration.
 *
 * These values are PUBLISHABLE (safe in the client bundle).
 * Get them from your Firebase project → Project settings → General → Your apps,
 * and the VAPID key from Project settings → Cloud Messaging → Web Push certificates.
 *
 * Leave blank to keep push notifications disabled — the in-app notification
 * centre keeps working either way.
 */
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  messagingSenderId: "",
  appId: "",
};

/** Web Push certificate key pair (public VAPID key). */
export const firebaseVapidKey = "";

export const firebasePushConfigured =
  !!firebaseConfig.apiKey && !!firebaseConfig.projectId && !!firebaseConfig.messagingSenderId && !!firebaseVapidKey;
