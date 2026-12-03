"use client";
import { useEffect } from "react";
import { saveUserTimezone } from "../actions/user";

export function TimezoneSync() {
  useEffect(() => {
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    saveUserTimezone(userTimezone);
  }, []);

  return null; 
}