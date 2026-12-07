import type { MetadataRoute } from "next";

// 홈 화면에 추가하면 앱처럼 열리게 한다 (iOS는 홈 화면에 추가해야 웹 푸시를 받을 수 있음)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "sweets 사장님",
    short_name: "sweets",
    start_url: "/inbox",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
