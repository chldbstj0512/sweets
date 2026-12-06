import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import { todayKST } from "@/lib/time";

// 손님 메시지 -> 예약 카드 초안
export const draftSchema = z.object({
  is_order: z.boolean().describe("주문·예약 요청이면 true, 단순 문의·인사면 false"),
  customer_name: z.string().nullable().describe("손님 이름. 메시지에 없으면 null"),
  contact: z.string().nullable().describe("전화번호. 없으면 null"),
  pickup_date: z.string().nullable().describe("픽업 날짜 YYYY-MM-DD. 불확실하면 null"),
  pickup_time: z.string().nullable().describe("픽업 시각 HH:MM (24시간). 불확실하면 null"),
  items: z
    .array(
      z.object({
        menu_name: z.string().describe("가게 메뉴 목록에 있으면 그 이름 그대로"),
        menu_id: z.string().nullable().describe("가게 메뉴 목록의 id. 맞는 메뉴가 없으면 null"),
        quantity: z.number().int().min(1),
      }),
    )
    .describe("주문 메뉴와 수량"),
  missing: z.array(z.string()).describe("예약 확정에 필요한데 빠진 항목. 예: 연락처, 픽업 시간"),
  summary: z.string().describe("사장님이 한눈에 볼 한 줄 요약"),
});
export type Draft = z.infer<typeof draftSchema>;

type Menu = { id: string; name: string };

export async function extractDraft(text: string, menus: Menu[]): Promise<Draft> {
  const today = todayKST();
  const menuList = menus.length
    ? menus.map((m) => `- ${m.name} (id: ${m.id})`).join("\n")
    : "(등록된 메뉴 없음: 손님이 쓴 메뉴 이름을 그대로 쓰고 menu_id는 null)";

  const { output } = await generateText({
    // Vercel AI Gateway 모델 문자열. 환경변수 AI_MODEL로 바꿀 수 있다.
    model: process.env.AI_MODEL || "anthropic/claude-haiku-4.5",
    output: Output.object({ schema: draftSchema }),
    system:
      "너는 한국 디저트 가게의 주문 비서야. 손님이 인스타 DM이나 카카오톡으로 보낸 메시지에서 예약 정보를 정확히 뽑아. " +
      "추측하지 말고, 메시지에 없거나 애매한 값은 null로 두고 missing에 적어. " +
      `오늘은 ${today}(한국 시간)이고, '내일', '24일', '이번 주 토요일' 같은 표현은 오늘을 기준으로 날짜로 바꿔. ` +
      "'오후 3시'는 15:00이야. 메뉴 이름은 가게 메뉴 목록과 가장 가까운 것으로 맞춰.",
    prompt: `가게 메뉴 목록:\n${menuList}\n\n손님 메시지:\n"""\n${text}\n"""`,
  });
  // 모델이 목록에 없는 id를 만들어내지 않도록 한 번 더 거른다
  const ids = new Set(menus.map((m) => m.id));
  return {
    ...output,
    items: output.items.map((i) => ({ ...i, menu_id: i.menu_id && ids.has(i.menu_id) ? i.menu_id : null })),
  };
}
