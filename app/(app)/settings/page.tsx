import { requireStore } from "@/lib/store";
import { saveAutoReply, saveStoreName, signOut } from "../actions";
import { PushButton } from "./push-button";

const IG_MSG: Record<string, string> = {
  connected: "인스타 계정이 연결됐어요. 이제 DM이 인박스로 들어와요.",
  denied: "인스타 연결을 취소했어요.",
  invalid: "연결 요청이 만료됐어요. 다시 시도해 주세요.",
  failed: "연결에 실패했어요. 프로페셔널 계정인지, 테스터 초대를 수락했는지 확인해 주세요.",
};

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { ig } = await searchParams;
  const { store } = await requireStore();
  const notice = typeof ig === "string" ? IG_MSG[ig] : null;
  const st = store as typeof store & { auto_ack: boolean; auto_confirm: boolean; auto_remind: boolean; ack_text: string; confirm_text: string; bank_account: string | null };

  return (
    <main className="md:max-w-2xl">
      <div className="px-5 pt-6">
        <h1 className="title text-[26px]">설정</h1>
      </div>
      {notice && <p className="mx-4 mt-3 card px-4 py-3 text-sm">{notice}</p>}

      <section className="card mx-4 mt-4 p-4">
        <h2 className="text-sm font-bold">가게 정보</h2>
        <form action={saveStoreName} className="flex gap-2 mt-2">
          <input
            name="name"
            defaultValue={store.name}
            aria-label="가게 이름"
            className="flex-1 min-w-0 h-11 rounded-xl border border-line bg-white px-3 text-[15px] outline-none focus:border-plum"
          />
          <button className="h-11 px-4 rounded-xl border border-[#d8d3c9] bg-white text-sm font-medium">저장</button>
        </form>
      </section>

      <section className="card mx-4 mt-3 p-4">
        <h2 className="text-sm font-bold">채널 연결</h2>
        <div className="flex items-center gap-2 mt-3">
          <span className="badge-instagram text-[11px] font-bold rounded-md px-1.5 py-0.5">인스타</span>
          <span className="text-sm">{store.ig_username ? `@${store.ig_username} 연결됨` : "연결 안 됨"}</span>
          <a
            href="/api/instagram/connect"
            className="ml-auto h-10 px-4 btn text-sm flex items-center"
          >
            {store.ig_username ? "다시 연결" : "연결하기"}
          </a>
        </div>
        <p className="text-xs text-muted mt-2 leading-relaxed">
          인스타그램 공식 로그인 화면으로 이동해요. 스위츠는 비밀번호를 받지 않아요. 프로페셔널(비즈니스·크리에이터)
          계정만 연결할 수 있어요.
        </p>
        <div className="flex items-center gap-2 mt-4">
          <span className="badge-kakao text-[11px] font-bold rounded-md px-1.5 py-0.5">카카오</span>
          <span className="text-sm text-muted">캡처 올리기로 지원 예정</span>
        </div>
        <div className="flex items-center gap-2 mt-2">
          <span className="badge-naver text-[11px] font-bold rounded-md px-1.5 py-0.5">네이버</span>
          <span className="text-sm text-muted">예약 메일 연동 예정</span>
        </div>
      </section>

      <section className="card mx-4 mt-3 p-4">
        <h2 className="text-sm font-bold">새 주문 알림</h2>
        <p className="text-xs text-muted mt-1 leading-relaxed">
          인스타 앱 알림이 안 와도 스위츠가 직접 알려드려요. 아이폰은 Safari에서 &apos;홈 화면에 추가&apos;한 뒤
          켜주세요.
        </p>
        <PushButton publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      </section>

      <section className="card mx-4 mt-3 p-4">
        <h2 className="text-sm font-bold">자동 답장</h2>
        <form action={saveAutoReply} className="mt-3 space-y-3 text-sm">
          <label className="flex items-center gap-3">
            <span className="flex-1">새 주문 DM → 접수 안내</span>
            <input type="checkbox" name="auto_ack" defaultChecked={st.auto_ack} className="w-5 h-5 accent-plum" />
          </label>
          <textarea name="ack_text" defaultValue={st.ack_text} rows={2} aria-label="접수 안내 문구" className="w-full rounded-xl border border-line p-3 text-[13px]" />
          <label className="flex items-center gap-3">
            <span className="flex-1">예약 확정 → 확정 안내 + 입금 계좌</span>
            <input type="checkbox" name="auto_confirm" defaultChecked={st.auto_confirm} className="w-5 h-5 accent-plum" />
          </label>
          <textarea name="confirm_text" defaultValue={st.confirm_text} rows={2} aria-label="확정 안내 문구" className="w-full rounded-xl border border-line p-3 text-[13px]" />
          <input name="bank_account" defaultValue={st.bank_account ?? ""} placeholder="입금 계좌 (예: 카카오뱅크 3333-00-0000000 홍길동)" aria-label="입금 계좌" className="w-full h-11 rounded-xl border border-line px-3 text-[13px]" />
          <label className="flex items-center gap-3">
            <span className="flex-1">픽업 전날 → 리마인드 <span className="text-muted text-xs">(준비 중)</span></span>
            <input type="checkbox" name="auto_remind" defaultChecked={st.auto_remind} className="w-5 h-5 accent-plum" />
          </label>
          <button className="w-full h-11 btn text-sm">저장</button>
        </form>
      </section>

      <form action={signOut} className="px-4 mt-6">
        <button className="w-full h-11 text-sm text-muted underline">로그아웃</button>
      </form>
    </main>
  );
}
