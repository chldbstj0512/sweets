export const metadata = { title: "개인정보 처리방침 · sweets" };

// v1 초안: 사업자등록 후 사업자 정보와 담당자 연락처를 채워 넣어야 한다.
export default function PrivacyPage() {
  return (
    <main className="max-w-2xl mx-auto px-6 py-12 text-sm leading-7">
      <h1 className="text-2xl font-bold mb-6">개인정보 처리방침</h1>
      <p>스위츠(이하 &quot;서비스&quot;)는 디저트 가게 사장님의 예약 관리를 돕기 위해 아래 정보를 처리합니다.</p>
      <h2 className="font-bold mt-6">1. 처리하는 정보</h2>
      <ul className="list-disc pl-5">
        <li>사장님: 카카오 로그인 정보(회원 식별자, 닉네임), 가게 이름</li>
        <li>사장님이 연결한 인스타그램 계정의 아이디와 접근 토큰</li>
        <li>손님이 가게로 보낸 인스타그램 메시지 내용, 손님 아이디, 메시지에 적힌 이름·연락처·주문 내용</li>
      </ul>
      <h2 className="font-bold mt-6">2. 이용 목적</h2>
      <p>주문 메시지를 모아 보여주고, 예약 정보를 정리하고, 사장님의 답장을 전송하기 위해서만 사용합니다.</p>
      <h2 className="font-bold mt-6">3. 보관 기간과 삭제</h2>
      <p>
        사장님이 탈퇴하거나 인스타그램 연결을 해제하면 관련 정보를 삭제합니다. 데이터 삭제를 원하시면 아래
        연락처로 요청해 주세요.
      </p>
      <h2 className="font-bold mt-6">4. 문의</h2>
      <p>[사업자명] · [이메일] (사업자등록 후 기재)</p>
    </main>
  );
}
