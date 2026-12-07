# sweets — 사장님 예약관리 v1

인스타 DM으로 들어온 디저트 주문을 AI가 예약 카드로 정리하고, 사장님은 확인·답장·생산 수량 관리만 하면 되는 웹앱(PWA).

- Next.js 16 (App Router) · Supabase (Auth·DB) · Vercel · Vercel AI Gateway
- 화면: 인박스 · 예약 카드(확정·답장) · 예약 · 생산 보드 · 메뉴 · 설정

## 흐름

```
손님 인스타 DM
  → Meta 웹훅  POST /api/instagram/webhook  (서명 검증 후 messages 저장)
  → 응답 후 처리: 손님 아이디 조회 → AI 예약 카드 초안(draft) → 웹 푸시
사장님: 인박스 → 예약 카드 확인/수정 → 예약 확정 (reservations + reservation_items)
        답장 입력 → POST graph.instagram.com/me/messages
```

## 처음 한 번 설정

### 1. Supabase (`sweets` 프로젝트, 이미 테이블 생성됨)
- Project Settings → API Keys → **Secret key** 복사 → Vercel `SUPABASE_SECRET_KEY`
- Authentication → Sign In / Providers → **Kakao** 켜기
  - 카카오 디벨로퍼스에서 앱 생성 → REST API 키 = Client ID, 보안 → Client Secret
  - 카카오 로그인 Redirect URI: `https://jtvbmetrvxylipzisnai.supabase.co/auth/v1/callback`
  - 동의항목: 닉네임(필수). 이메일은 비즈 앱 전환 전엔 못 받으므로 Supabase Kakao 설정에서 "Allow users without an email" 켜기
- Authentication → URL Configuration → Site URL = 배포 주소, Redirect URLs에 `https://sweets-lake.vercel.app/auth/callback` 추가

### 2. Meta (인스타 DM)
1. developers.facebook.com → 앱 만들기 → 사용 사례 "Instagram에서 메시지 및 콘텐츠 관리"
2. Instagram → **API setup with Instagram login**
   - Instagram 앱 ID/시크릿 → `IG_APP_ID`, `IG_APP_SECRET`
   - 비즈니스 로그인 설정 → 리디렉션 URL: `https://sweets-lake.vercel.app/api/instagram/callback`
   - 웹훅: 콜백 URL `https://sweets-lake.vercel.app/api/instagram/webhook`, 확인 토큰 = `IG_WEBHOOK_VERIFY_TOKEN` 값 → `messages` 구독
3. 앱 역할 → Instagram 테스터로 내 테스트 가게 계정(공개 프로페셔널 계정) 추가 → 인스타 앱에서 초대 수락
4. 앱 설정 → 기본 설정: 개인정보처리방침 URL `https://sweets-lake.vercel.app/privacy`

### 3. 웹 푸시 키
```
npx web-push generate-vapid-keys
```
→ `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`

### 4. Vercel 환경변수
`.env.example` 참고. AI Gateway는 Vercel에 배포하면 키 없이 동작(로컬은 `vercel env pull`).

## 테스트 순서
1. 배포 주소로 접속 → 카카오로 시작하기
2. 설정 → 인스타 연결하기 (테스트 가게 계정으로 로그인·허용)
3. 설정 → 이 기기에서 알림 켜기
4. 메뉴 탭에서 메뉴 2~3개 등록
5. 개인 인스타 계정으로 테스트 가게 계정에 "12/24 오후 3시 딸기 케이크 1호 2개 픽업할게요 김민지예요" DM
6. 알림 → 인박스 → 예약 카드 확인 → 답장 → 예약 확정 → 생산 보드 확인

## 데이터베이스
`supabase/migrations/` 참고. 모든 테이블 RLS 적용(내 가게 데이터만). 인스타 토큰은 `store_secrets`에 두고 브라우저에서 접근 불가(서버 secret key만).
