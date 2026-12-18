export const urlBase64ToUint8Array = (value: string) => {
    const padding = "=".repeat((4 - (value.length % 4)) % 4);
    const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(base64);
    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
};

export const REMINDER_TIMES = Array.from({ length: 13 }, (_, index) => {
    const minutes = 17 * 60 + index * 30;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

export type PushSupport = "supported" | "install" | "unsupported";

export const pushSupport = (): PushSupport => {
    if (typeof window === "undefined") return "unsupported";
    const hasWorker = "serviceWorker" in navigator;
    if (hasWorker && "PushManager" in window && "Notification" in window) return "supported";
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    return ios && hasWorker ? "install" : "unsupported";
};
