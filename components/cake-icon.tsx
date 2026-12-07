// 무드보드 규칙: 3D 아이콘은 온보딩·빈 화면에만
export function CakeIcon({ size = 140 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <linearGradient id="ck1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FBE3EA" /><stop offset="1" stopColor="#E7B4C3" /></linearGradient>
        <linearGradient id="ck2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#F3E6EA" /></linearGradient>
        <radialGradient id="ck3" cx=".35" cy=".35" r=".7"><stop offset="0" stopColor="#FF8A9B" /><stop offset="1" stopColor="#D8344F" /></radialGradient>
      </defs>
      <ellipse cx="48" cy="80" rx="34" ry="7" fill="#4B1F3F" opacity=".12" />
      <rect x="16" y="40" width="64" height="38" rx="12" fill="url(#ck1)" />
      <path d="M16 50c6 6 12 6 16 0s10-6 16 0 10 6 16 0 10-6 16 0V46a12 12 0 0 0-12-12H28a12 12 0 0 0-12 12z" fill="url(#ck2)" />
      <circle cx="48" cy="28" r="10" fill="url(#ck3)" />
      <path d="M48 18c2-5 7-6 9-5-2 3-5 5-9 5z" fill="#3E8E5A" />
    </svg>
  );
}
