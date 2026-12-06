"use client";

import { useEffect, useState } from "react";
import { savePushSubscription } from "../actions";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushButton({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<"idle" | "on" | "unsupported" | "denied" | "working">("idle");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setState("unsupported");
      return;
    }
    navigator.serviceWorker.register("/sw.js").then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      if (sub) setState("on");
    });
  }, []);

  async function enable() {
    setState("working");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setState("denied");
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    await savePushSubscription(json);
    setState("on");
  }

  if (!publicKey) return <p className="text-xs text-red-700 mt-3">푸시 키(VAPID)가 아직 설정되지 않았어요.</p>;
  if (state === "unsupported")
    return <p className="text-xs text-muted mt-3">이 브라우저는 알림을 지원하지 않아요. 홈 화면에 추가해 주세요.</p>;
  if (state === "on") return <p className="text-sm font-medium text-ok mt-3">이 기기에서 알림 받는 중 ✓</p>;

  return (
    <div className="mt-3">
      <button
        onClick={enable}
        disabled={state === "working"}
        className="w-full h-11 rounded-xl bg-ink text-white text-sm font-bold disabled:opacity-60"
      >
        {state === "working" ? "켜는 중…" : "이 기기에서 알림 켜기"}
      </button>
      {state === "denied" && (
        <p className="text-xs text-red-700 mt-2">알림이 차단돼 있어요. 브라우저 설정에서 허용해 주세요.</p>
      )}
    </div>
  );
}
