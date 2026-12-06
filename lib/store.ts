import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Store = {
  id: string;
  owner_id: string;
  name: string;
  ig_user_id: string | null;
  ig_username: string | null;
  pickup_hours: string | null;
};

// 로그인한 사장님의 가게를 가져온다. 처음 로그인이면 가게를 하나 만들어 준다.
export async function requireStore() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: existing } = await supabase
    .from("stores")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (existing) return { supabase, user, store: existing as Store };

  const { data: created, error } = await supabase
    .from("stores")
    .insert({ owner_id: user.id })
    .select("*")
    .single();
  if (error) throw error;
  return { supabase, user, store: created as Store };
}
