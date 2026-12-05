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
      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
        <p className="text-sm text-amber-700 font-medium flex items-center gap-2">
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          Push notifications are not supported in this browser.
        </p>
      </div>
    );
  }
  if (permissionDenied) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
        <p className="text-sm text-red-700 font-medium flex items-center gap-2">
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
            />
          </svg>
          Notifications blocked. Click the lock icon in your browser address bar
          to allow.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-slate-200 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
  
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center shrink-0 mt-0.5">
          <svg
            className="w-5 h-5 text-indigo-600"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
            />
          </svg>
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-800">
            Browser Notifications
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Get real-time alerts on your screen for upcoming interviews, even
            when this tab is closed.
          </p>
        </div>
      </div>

      <div className="shrink-0 flex items-center">
        {isSubscribed ? (
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-100">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Enabled
            </span>
            <button
              type="button"
              onClick={unsubscribe}
              disabled={isPending}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-800 transition-colors disabled:opacity-50"
            >
              {isPending ? "Disabling..." : "Disable"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={subscribe}
            disabled={isPending}
            className="px-5 py-2.5 bg-slate-900 text-white rounded-lg text-sm font-semibold hover:bg-slate-800 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending ? "Enabling..." : "Enable Notifications"}
          </button>
        )}
      </div>
    </div>
  );
}
