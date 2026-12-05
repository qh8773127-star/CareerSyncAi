"use client";

import { usePushNotifications } from "@/hooks/use-push-notifications";

interface PushNotificationManagerProps {
  initialSubscribed?: boolean;
}

export default function PushNotificationManager({
  initialSubscribed = false,
}: PushNotificationManagerProps) {
  const {
    isSupported,
    isSubscribed,
    permissionDenied,
    isPending,
    subscribe,
    unsubscribe,
  } = usePushNotifications(initialSubscribed);

  if (!isSupported) {
    return (
      <p className="text-xs text-slate-500">
        Push notifications are not supported in this browser.
      </p>
    );
  }

  if (permissionDenied) {
    return (
      <p className="text-xs text-amber-600 font-medium">
        Notifications blocked in browser settings. Click the lock icon in the address bar to allow.
      </p>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {isSubscribed ? (
        <>
          <span className="text-sm text-emerald-600 font-medium">
            Notifications Enabled
          </span>
          <button
            type="button"
            onClick={unsubscribe}
            disabled={isPending}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200 disabled:opacity-50"
          >
            {isPending ? "Updating..." : "Disable"}
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={subscribe}
          disabled={isPending}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isPending ? "Enabling..." : "Enable Notifications"}
        </button>
      )}
    </div>
  );
}