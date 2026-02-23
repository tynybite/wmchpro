"use client";

import { useEffect, useRef, useState, useCallback } from "react";

/**
 * SessionManager — Transparent session lifecycle for authenticated pages.
 *
 * Behavior:
 * 1. Silently refreshes the access token every 12 minutes (before 15min expiry)
 * 2. Tracks user activity (mouse, keyboard, scroll, touch)
 * 3. Shows a warning modal after 12 min of inactivity
 * 4. Auto-logs out after 15 min of total inactivity
 * 5. If refresh fails (refresh token also expired), logs out immediately
 */

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;        // 10 min — refresh well before 1h expiry
const INACTIVITY_WARNING_MS = 12 * 60 * 1000;      // 12 min — show warning
const INACTIVITY_LOGOUT_MS = 15 * 60 * 1000;       // 15 min — auto logout
const COUNTDOWN_SECONDS = Math.floor(
  (INACTIVITY_LOGOUT_MS - INACTIVITY_WARNING_MS) / 1000
); // 3 min = 180s

export default function SessionManager() {
  const [showWarning, setShowWarning] = useState(false);
  const showWarningRef = useRef(false);
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);

  const lastActivityRef = useRef(Date.now());
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const landingUrl =
    process.env.NEXT_PUBLIC_LANDING_URL ?? "";

  // Check if "Remember Me" is active (session_persist cookie is readable by JS)
  const isPersistent = typeof document !== "undefined" &&
    document.cookie.split("; ").some((c) => c.startsWith("session_persist="));

  const performLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Best effort
    }
    window.location.href = `${landingUrl}/login?reason=session_expired`;
  }, [landingUrl]);

  const refreshToken = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/refresh", { method: "POST" });
      if (!res.ok) {
        // Refresh failed — session is truly dead
        performLogout();
      }
    } catch {
      performLogout();
    }
  }, [performLogout]);

  const clearAllTimers = useCallback(() => {
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
  }, []);

  const resetInactivityTimers = useCallback(() => {
    // Skip inactivity tracking entirely if "Remember Me" is on
    if (isPersistent) return;

    lastActivityRef.current = Date.now();
    clearAllTimers();
    setShowWarning(false);
    showWarningRef.current = false;
    setCountdown(COUNTDOWN_SECONDS);

    // Set warning timer
    warningTimerRef.current = setTimeout(() => {
      setShowWarning(true);
      showWarningRef.current = true;
      setCountdown(COUNTDOWN_SECONDS);

      // Start countdown
      countdownRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (countdownRef.current) clearInterval(countdownRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      // Set auto-logout
      logoutTimerRef.current = setTimeout(() => {
        performLogout();
      }, INACTIVITY_LOGOUT_MS - INACTIVITY_WARNING_MS);
    }, INACTIVITY_WARNING_MS);
  }, [isPersistent, clearAllTimers, performLogout]);

  const handleStayLoggedIn = useCallback(() => {
    resetInactivityTimers();
    refreshToken(); // Also refresh the token for good measure
  }, [resetInactivityTimers, refreshToken]);

  // Track user activity (only when inactivity timeout is active)
  useEffect(() => {
    if (isPersistent) return;

    const activityEvents = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    // Throttle activity updates (only reset every 30s at most)
    let throttleTimer: ReturnType<typeof setTimeout> | null = null;
    const handleActivity = () => {
      if (throttleTimer) return;
      throttleTimer = setTimeout(() => {
        throttleTimer = null;
      }, 30_000);

      // Only reset if warning is NOT showing (use ref to avoid stale closure)
      if (!showWarningRef.current) {
        resetInactivityTimers();
      }
    };

    activityEvents.forEach((event) =>
      window.addEventListener(event, handleActivity, { passive: true })
    );

    return () => {
      activityEvents.forEach((event) =>
        window.removeEventListener(event, handleActivity)
      );
      if (throttleTimer) clearTimeout(throttleTimer);
    };
  }, [isPersistent, resetInactivityTimers]);

  // Setup initial timers and refresh interval
  useEffect(() => {
    if (!isPersistent) {
      resetInactivityTimers();
    }

    // Periodic token refresh runs regardless of remember-me
    refreshTimerRef.current = setInterval(refreshToken, REFRESH_INTERVAL_MS);

    return () => {
      clearAllTimers();
      if (refreshTimerRef.current) clearInterval(refreshTimerRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!showWarning) return null;

  const minutes = Math.floor(countdown / 60);
  const seconds = countdown % 60;
  const timeStr =
    minutes > 0
      ? `${minutes}:${seconds.toString().padStart(2, "0")}`
      : `${seconds}s`;

  return (
    <div
      className="session-timeout-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
      aria-describedby="session-timeout-desc"
    >
      <div className="session-timeout-backdrop" />
      <div className="session-timeout-modal">
        {/* Animated ring */}
        <div className="session-timeout-ring-wrap">
          <svg viewBox="0 0 120 120" className="session-timeout-ring-svg">
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              opacity="0.1"
            />
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 54}
              strokeDashoffset={
                2 * Math.PI * 54 * (1 - countdown / COUNTDOWN_SECONDS)
              }
              className="session-timeout-ring-progress"
            />
          </svg>
          <span className="session-timeout-countdown">{timeStr}</span>
        </div>

        <h2 id="session-timeout-title" className="session-timeout-title">
          Session Expiring
        </h2>
        <p id="session-timeout-desc" className="session-timeout-desc">
          You&apos;ve been inactive. Your session will expire in{" "}
          <strong>{timeStr}</strong>. Would you like to stay logged in?
        </p>

        <div className="session-timeout-actions">
          <button
            onClick={performLogout}
            className="session-timeout-btn-logout"
          >
            Log Out
          </button>
          <button
            onClick={handleStayLoggedIn}
            className="session-timeout-btn-stay"
            autoFocus
          >
            Stay Logged In
          </button>
        </div>
      </div>
    </div>
  );
}
