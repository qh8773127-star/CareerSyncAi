"use client";

import { useState, useTransition, useSyncExternalStore } from "react";
import { toast } from "sonner";
import {
  urlBase64ToUint8Array,
  isPushSupportedInBrowser,
} from "@/app/utils/push-utils";

const emptySubscribe = () => () => {};

export function usePushNotifications(initialSubscribed: boolean) {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    isPushSupportedInBrowser,
    () => false,
  );

  const [isSubscribed, setIsSubscribed] = useState<boolean>(initialSubscribed);
  const [permissionDenied, setPermissionDenied] = useState<boolean>(false);
  const [isPending, startTransition] = useTransition();

  const subscribe = () => {
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      toast.error("Push configuration error: Missing VAPID key.");
      return;
    }

    startTransition(async () => {
      try {
        if (Notification.permission === "denied") {
          setPermissionDenied(true);
          toast.error(
            "Notifications are blocked. Enable them in browser settings.",
          );
          return;
        }

        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        await navigator.serviceWorker.ready;

        let sub = await registration.pushManager.getSubscription();
        if (!sub) {
          sub = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidKey),
          });
        }

        const response = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sub.toJSON()),
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to save subscription.");
        }

        setIsSubscribed(true);
        setPermissionDenied(false);
        toast.success("Push notifications enabled!");
      } catch (err: unknown) {
        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "denied"
        ) {
          setPermissionDenied(true);
          toast.error(
            "Permission denied. Allow notifications in browser settings.",
          );
          return;
        }
        toast.error(
          err instanceof Error
            ? err.message
            : "Could not enable push notifications.",
        );
      }
    });
  };

  const unsubscribe = () => {
    startTransition(async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const sub = await registration?.pushManager.getSubscription();

        if (sub) {
          const response = await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });

          if (!response.ok) throw new Error("Failed to remove subscription.");
          await sub.unsubscribe();
        }

        setIsSubscribed(false);
        toast.success("Push notifications disabled.");
      } catch (err: unknown) {
        toast.error(
          err instanceof Error
            ? err.message
            : "Could not disable notifications.",
        );
      }
    });
  };

  return {
    isSupported,
    isSubscribed,
    permissionDenied,
    isPending,
    subscribe,
    unsubscribe,
  };
}
