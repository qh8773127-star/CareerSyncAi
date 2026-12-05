"use client";

import { useEffect, useState } from "react";
import { usePushNotifications } from "@/hooks/use-push-notifications";

interface PushNotificationManagerProps {
  initialSubscribed?: boolean;
}

function BellIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

function BellOffIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" />
      <path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

function SpinnerIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      className={`animate-spin ${className}`}
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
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

  const [showFeedback, setShowFeedback] = useState(false);

  const feedbackMessage =
    showFeedback && !isPending
      ? permissionDenied
        ? "Blocked in browser"
        : isSubscribed
          ? "Interview alerts enabled"
          : "Interview alerts paused"
      : null;

  useEffect(() => {
    if (!showFeedback || isPending) return;

    const timer = window.setTimeout(() => {
      setShowFeedback(false);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [showFeedback, isPending, isSubscribed]);

  if (!isSupported) return null;

  const handleToggle = () => {
    setShowFeedback(true);
    if (isSubscribed) {
      unsubscribe();
    } else {
      subscribe();
    }
  };

  if (permissionDenied) {
    return (
      <div
        role="status"
        aria-live="polite"
        title="Notifications are blocked. Click the lock icon in your browser address bar to allow."
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200/80 select-none shrink-0"
      >
        <BellOffIcon className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Blocked</span>
      </div>
    );
  }

  return (
    <div className="relative inline-flex items-center gap-2 shrink-0">
      {/* 5-Second Ephemeral Status Pill */}
      {feedbackMessage && (
        <span
          role="status"
          aria-live="polite"
          className="fixed top-16 right-4 sm:static z-50 px-3 py-1 rounded-full text-xs font-medium bg-slate-900 text-white shadow-md sm:shadow-none"
        >
          {feedbackMessage}
        </span>
      )}
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        aria-pressed={isSubscribed}
        aria-busy={isPending}
        aria-label={
          isSubscribed
            ? "Disable interview push notifications"
            : "Enable interview push notifications"
        }
        title={
          isSubscribed
            ? "Push alerts active (Click to disable)"
            : "Enable push alerts for interviews"
        }
        className={`group inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-full text-xs font-medium border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${
          isSubscribed
            ? "bg-emerald-50/80 text-emerald-700 border-emerald-200 hover:bg-emerald-100/80"
            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-2xs"
        }`}
      >
        {isPending ? (
          <SpinnerIcon className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <span className="relative flex items-center justify-center">
            <BellIcon className="w-3.5 h-3.5 shrink-0" />
            {isSubscribed && (
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-2 ring-emerald-50" />
            )}
          </span>
        )}

        <span className="hidden sm:inline">
          {isPending
            ? "Syncing..."
            : isSubscribed
              ? "Alerts On"
              : "Enable Alerts"}
        </span>
      </button>
    </div>
  );
}