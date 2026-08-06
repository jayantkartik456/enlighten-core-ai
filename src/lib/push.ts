/**
 * Browser push (Firebase Cloud Messaging) helper.
 * Degrades gracefully: when Firebase isn't configured, push is simply unavailable
 * and the in-app notification centre handles everything.
 */
import { firebaseConfig, firebasePushConfigured, firebaseVapidKey } from "./firebase-config";
import { registerPushToken } from "./push.functions";

export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    firebasePushConfigured
  );
}

export function pushState(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  if (!pushSupported()) return { ok: false, error: "Push notifications are not configured yet" };
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return { ok: false, error: "Permission denied" };

    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    const { initializeApp, getApps } = await import("firebase/app");
    const { getMessaging, getToken, onMessage } = await import("firebase/messaging");

    const app = getApps().length ? getApps()[0]! : initializeApp(firebaseConfig);
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: firebaseVapidKey,
      serviceWorkerRegistration: registration,
    });
    if (!token) return { ok: false, error: "Could not obtain a device token" };

    await registerPushToken({
      data: { token, platform: "web", userAgent: navigator.userAgent },
    });

    onMessage(messaging, (payload) => {
      const title = payload.notification?.title ?? "EduNova";
      new Notification(title, { body: payload.notification?.body ?? "" });
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Push setup failed" };
  }
}
