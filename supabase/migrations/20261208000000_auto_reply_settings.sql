-- 자동 답장 설정 (새 주문 접수 안내 / 확정 안내+입금 계좌 / 픽업 전날 리마인드)
alter table public.stores
  add column auto_ack boolean not null default true,
  add column auto_confirm boolean not null default true,
  add column auto_remind boolean not null default false,
  add column bank_account text,
  add column ack_text text not null default '안녕하세요! 주문 확인했어요. 확인 후 바로 답장드릴게요 :)',
  add column confirm_text text not null default '예약 확정됐어요! 픽업 시간에 맞춰 준비해 둘게요.';
