import { requireStore } from "@/lib/store";
import { saveMenu, toggleMenu } from "../actions";

export default async function MenuPage() {
  const { supabase, store } = await requireStore();
  const { data: menus } = await supabase
    .from("menus")
    .select("id, name, price, daily_limit, active")
    .eq("store_id", store.id)
    .order("active", { ascending: false })
    .order("name");

  const field = "h-11 rounded-xl border border-line bg-white px-3 text-[15px] outline-none focus:border-plum min-w-0";

  return (
    <main>
      <div className="px-5 pt-6">
        <h1 className="text-[26px] font-bold tracking-tight">메뉴</h1>
        <p className="text-sm text-muted mt-1">메뉴를 등록하면 AI가 주문 메뉴를 더 정확히 맞춰요</p>
      </div>

      <form action={saveMenu} className="card mx-4 mt-4 p-4 space-y-2">
        <p className="text-sm font-bold">새 메뉴</p>
        <input name="name" required aria-label="메뉴 이름" placeholder="예: 딸기 생크림 케이크 1호" className={`${field} w-full`} />
        <div className="flex gap-2">
          <input name="price" inputMode="numeric" aria-label="가격" placeholder="가격(원)" className={`${field} flex-1`} />
          <input name="daily_limit" inputMode="numeric" aria-label="일일 한정 수량" placeholder="하루 수량" className={`${field} flex-1`} />
        </div>
        <button className="w-full h-11 rounded-xl bg-plum text-white font-bold">추가</button>
      </form>

      <ul className="px-4 pt-4 space-y-2">
        {(menus ?? []).map((m) => (
          <li key={m.id} className={`card p-4 ${m.active ? "" : "opacity-60"}`}>
            <form action={saveMenu} className="space-y-2">
              <input type="hidden" name="id" value={m.id} />
              <input name="name" defaultValue={m.name} aria-label="메뉴 이름" className={`${field} w-full font-bold`} />
              <div className="flex gap-2">
                <input name="price" defaultValue={m.price ?? ""} inputMode="numeric" aria-label="가격" placeholder="가격(원)" className={`${field} flex-1`} />
                <input name="daily_limit" defaultValue={m.daily_limit ?? ""} inputMode="numeric" aria-label="일일 한정 수량" placeholder="하루 수량" className={`${field} flex-1`} />
              </div>
              <div className="flex gap-2">
                <button className="flex-1 h-10 rounded-xl border border-[#d8d3c9] bg-white text-sm font-medium">저장</button>
                <button
                  formAction={toggleMenu}
                  name="active"
                  value={m.active ? "false" : "true"}
                  className="flex-1 h-10 rounded-xl border border-[#d8d3c9] bg-white text-sm font-medium"
                >
                  {m.active ? "판매 중지" : "판매 재개"}
                </button>
              </div>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
