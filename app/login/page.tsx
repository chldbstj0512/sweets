import { KakaoButton } from "./kakao-button";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <main className="min-h-dvh flex flex-col justify-between px-6 pt-24 pb-12 max-w-md mx-auto">
      <div>
        <p className="wordmark text-4xl">sweets</p>
        <h1 className="mt-6 text-2xl font-bold leading-snug">
          인스타·카톡으로 들어온 주문,
          <br />
          예약 카드 하나로 모아드려요
        </h1>
        <p className="mt-3 text-sm text-muted">디저트 가게 사장님 전용 예약관리</p>
      </div>
      <div className="space-y-3">
        {error && <p className="text-sm text-red-700">로그인에 실패했어요. 다시 시도해 주세요.</p>}
        <KakaoButton />
        <p className="text-center text-xs text-muted">
          로그인하면 <a className="underline" href="/privacy">개인정보 처리방침</a>에 동의하게 돼요.
        </p>
      </div>
    </main>
  );
}
