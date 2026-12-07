import Link from "next/link";
import { requireStore } from "@/lib/store";
import { saveStoreName } from "../actions";
import { PushButton } from "../settings/push-button";

// 처음 로그인한 사장님: 가게 이름 → 인스타 연결 → 알림 켜기
export default async function WelcomePage() {
  const { store } = await requireStore();
  return (
    <main className="px-4 pt-7 pb-10 md:max-w-xl">
      <p className="label">시작 설정</p>
      <h1 className="title text-[22px] leading-snug mt-2">
        가게 인스타를 연결하면
        <br />
        DM 주문이 바로 들어와요
      </h1>
      <form action={saveStoreName} className="card p-4 mt-5">
        <label className="label" htmlFor="name">가게 이름</label>
        <div className="flex gap-2 mt-2">
          <input id="name" name="name" defaultValue={store.name} className="flex-1 min-w-0 h-11 rounded-xl border border-line px-3" />
          <button className="h-11 px-4 btn2 text-sm">저장</button>
        </div>
      </form>
      <section className="card p-4 mt-3">
        <h2 className="font-bold">인스타 계정 연결</h2>
        {store.ig_username ? (
          <p className="text-sm text-ok font-medium mt-2">@{store.ig_username} 연결됨 ✓</p>
        ) : (
          <>
            <p className="text-[13px] text-[#3a3a3a] leading-relaxed mt-2">인스타그램 공식 로그인 화면에서 연결해요. 스위츠는 비밀번호를 받지 않아요.</p>
            <a href="/api/instagram/connect" className="mt-3 w-full h-12 btn flex items-center justify-center">인스타로 연결하기</a>
            <p className="text-xs text-muted mt-2.5 leading-relaxed">프로페셔널(비즈니스·크리에이터) 계정만 연결돼요. 인스타 설정 → 메시지 → &apos;연결된 도구 접근 허용&apos;을 켜주세요.</p>
          </>
        )}
      </section>
      <section className="card p-4 mt-3">
        <h2 className="font-bold">새 주문 알림 받기</h2>
        <p className="text-[13px] text-[#3a3a3a] leading-relaxed mt-1.5">인스타 앱 알림이 안 와도 스위츠가 바로 알려드려요.</p>
        <PushButton publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      </section>
      <Link href="/inbox" className="mt-6 w-full h-12 btn flex items-center justify-center">시작하기</Link>
      <p className="text-center text-xs text-muted mt-2.5">나중에 설정에서도 할 수 있어요</p>
    </main>
  );
}
