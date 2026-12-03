"use client";

import { useEffect } from "react";
import { saveUserTimezone } from "../actions/user";

export default function TimezoneSync() {
  useEffect(() => {
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    const savedTimezone = localStorage.getItem("user_timezone");

    if (savedTimezone !== userTimezone) {
      saveUserTimezone(userTimezone).then((res) => {
        if (res.success) {
          localStorage.setItem("user_timezone", userTimezone);
          console.log("Timezone synced:", userTimezone);
        }
      });
    }
  }, []);

  return null;
}
