import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { local as supabase } from "@/lib/local";
import { getAnonymousUserId } from "@/lib/anon";
import { CATEGORY_META } from "@/lib/session";

type Session = {
  id: string;
  venting_text: string | null;
  emotion_category: string | null;
  ai_confirmation: string | null;
  reflection_text: string | null;
  ended_at_stage: string | null;
  created_at: string;
};

const STAGE_LABEL: Record<string, string> = {
  talk: "说了一会儿",
  reflect: "梳理了一下",
  walk: "和小狐狸走了一段",
  companion: "和小灯坐了一会儿",
  rest: "允许自己什么都不做",
  soothe: "允许自己什么都不做",
  confirm: "停在了被听见",
};

const fmtDate = (s: string) => {
  const d = new Date(s);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const Timeline = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("sessions")
        .select("id,venting_text,emotion_category,ai_confirmation,reflection_text,ended_at_stage,created_at")
        .eq("anonymous_user_id", getAnonymousUserId())
        .order("created_at", { ascending: false })
        .limit(100);
      setItems((data ?? []) as Session[]);
      setLoading(false);
    })();
  }, []);

  return (
    <div className="min-h-screen bg-[#FFF5F0] text-[#3a2a1f]">
      <header className="px-5 pt-5 pb-4 flex items-center justify-between">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 text-sm text-[#7a5a44]/70 hover:text-[#7a5a44]"
        >
          <ArrowLeft className="w-4 h-4" /> 返回
        </button>
        <h1 className="text-sm font-medium text-[#7a5a44]">时光轴</h1>
        <span className="w-12" />
      </header>

      <main className="w-full px-5 pb-16">
        {loading ? (
          <p className="text-center text-sm text-[#b9a597] py-20">读取中…</p>
        ) : items.length === 0 ? (
          <div className="text-center py-24 text-[#b9a597]">
            <p className="text-sm">这里空空的。</p>
            <p className="text-xs mt-2">每一次说出口,都会被悄悄存下来。</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((it) => {
              const meta = it.emotion_category
                ? CATEGORY_META[it.emotion_category as keyof typeof CATEGORY_META]
                : null;
              return (
                <li
                  key={it.id}
                  className="bg-white/70 border border-[#e8d6c8] rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {meta ? (
                        <span className="text-base">{meta.emoji}</span>
                      ) : (
                        <span className="text-base text-[#b9a597]">·</span>
                      )}
                      <span className="text-xs text-[#7a5a44]/80">
                        {meta?.name ?? "未分类"}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#b9a597]">{fmtDate(it.created_at)}</span>
                  </div>

                  {it.venting_text && (
                    <p className="text-[14px] leading-relaxed text-[#3a2a1f]/90 line-clamp-3 whitespace-pre-wrap">
                      {it.venting_text}
                    </p>
                  )}
                  {it.ai_confirmation && (
                    <p
                      className="mt-2 text-[13px] text-[#7a5a44] italic"
                      style={{ fontFamily: 'Georgia, "Songti SC", serif' }}
                    >
                      “{it.ai_confirmation}”
                    </p>
                  )}
                  {it.reflection_text && (
                    <p className="mt-2 text-[13px] text-[#3a2a1f]/75 line-clamp-2 whitespace-pre-wrap">
                      ✎ {it.reflection_text}
                    </p>
                  )}
                  {it.ended_at_stage && (
                    <p className="mt-2 text-[11px] text-[#b9a597]">
                      {STAGE_LABEL[it.ended_at_stage] ?? it.ended_at_stage}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
};

export default Timeline;
