"use client";

import { useSyncExternalStore } from "react";

// All consumers use the mobile breakpoint. Subscribe to crossings only,
// so resizing within a breakpoint doesn't re-render the entire app shell.
const DESKTOP = Object.freeze({ isMobile: false });
const MOBILE = Object.freeze({ isMobile: true });
const getServerSnapshot = () => DESKTOP;
let mobileQuery;
let phone;
let touch;

function getSnapshot() {
  if (!mobileQuery) {
    const ua = navigator.userAgent;
    const mobile = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i.test(ua);
    const tablet = /ipad|android(?!.*mobile)|tablet/i.test(ua);
    phone = mobile && !tablet;
    touch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    mobileQuery = window.matchMedia("(max-width: 768px)");
  }
  return phone || (touch && mobileQuery.matches) ? MOBILE : DESKTOP;
}

function subscribe(onChange) {
  getSnapshot();
  if (phone || !touch) return () => {};
  mobileQuery.addEventListener("change", onChange);
  return () => mobileQuery.removeEventListener("change", onChange);
}

export default function useDeviceDetection() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
