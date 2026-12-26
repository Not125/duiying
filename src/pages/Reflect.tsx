// 烦躁/焦虑 - 梳理书写
// 单页:发泄输入 -> 拿一个 AI 梳理问题 -> 在右侧/下方写思考 -> 完成
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { local as supabase } from "@/lib/local";
import { getAnonymousUserId } from "@/lib/anon";
import { toast } from "sonner";

const Reflect = () => {
  const navigate = useNavigate();
  const [stage, setStage] = useState<"vent" | "write">("vent");
  const [venting, setVenting] = useState("");
  const [question, setQuestion] = useState("");
  const [reflection, setReflection] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const goWrite = async () => {
    const v = venting.trim();
    if (!v) return;
    setLoading(true);
    setStage("write");
    try {
      const { data, error } = await supabase.functions.invoke("ai-companion", {
        body: { mode: "reflect_question", venting_text: v },
      });
      if (error) throw error;
      setQuestion(
        (data as any)?.content?.trim() || "这件事里,你最担心的是什么?",
      );
    } catch {
      setQuestion("这件事里,你最担心的是什么?");
    } finally {
      setLoading(false);
    }
  };

  const finish = async () => {
    setSaving(true);
    try {
      await supabase.from("sessions").insert({
        anonymous_user_id: getAnonymousUserId(),
        venting_text: venting.trim(),
        emotion_category: "fuzzy",
        reflection_text: reflection.trim() || null,
        ended_at_stage: "reflect",
      });
    } catch (e) {
      console.warn(e);
    }
    toast.success("已存入时光轴");
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#FFF5F0] text-[#3a2a1f] flex flex-col">
      <header className="px-5 pt-5 w-full flex items-center justify-between">
        <button
          onClick={() => (stage === "write" ? setStage("vent") : navigate("/"))}
          className="flex items-center gap-1.5 text-sm text-[#7a5a44]/70 hover:text-[#7a5a44]"
        >
          <ArrowLeft className="w-4 h-4" /> 返回
        </button>
        <span className="text-xs text-[#b9a597]">理一理 · 不评判</span>
      </header>

      {stage === "vent" ? (
        <main className="flex-1 w-full px-5 pt-8 pb-8 flex flex-col">
          <h1
            className="text-[20px] leading-relaxed text-[#3a2a1f] mb-1"
            style={{ fontFamily: 'Georgia, "Songti SC", serif' }}
          >
            脑子里乱乱的?
          </h1>
          <p className="text-sm text-[#7a5a44]/80 mb-5">先把它们倒出来。</p>
          <textarea
            value={venting}
            onChange={(e) => setVenting(e.target.value)}
            placeholder="想到什么写什么……不用整齐"
            className="flex-1 min-h-[240px] resize-none bg-white/70 border border-[#e8d6c8] rounded-2xl p-4 text-[15px] leading-relaxed text-[#3a2a1f] placeholder:text-[#b9a597] outline-none focus:border-[#d4a888]"
            autoFocus
          />
          <button
            onClick={goWrite}
            disabled={!venting.trim()}
            className="mt-4 w-full h-12 rounded-full bg-[#3a2a1f] text-[#FFF5F0] font-medium text-[15px] disabled:bg-[#e8d6c8] disabled:text-[#b9a597] hover:bg-[#2a1d14] active:scale-[0.99] transition-all"
          >
            倒完了,理一下
          </button>
        </main>
      ) : (
        <main className="flex-1 w-full px-5 pt-6 pb-8 grid md:grid-cols-2 gap-4">
          <section className="bg-white/70 border border-[#e8d6c8] rounded-2xl p-4 flex flex-col">
            <h3 className="text-xs uppercase tracking-wider text-[#b9a597] mb-2">
              你刚才说的
            </h3>
            <p className="text-sm leading-relaxed text-[#3a2a1f]/85 whitespace-pre-wrap mb-5 max-h-[180px] overflow-y-auto">
              {venting}
            </p>
            <div className="border-t border-[#e8d6c8] pt-4 mt-auto">
              <h3 className="text-xs uppercase tracking-wider text-[#b9a597] mb-2">
                想一想
              </h3>
              {loading ? (
                <div className="flex gap-1.5 py-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4a888] animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#d4a888] animate-bounce"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#d4a888] animate-bounce"
                    style={{ animationDelay: "300ms" }}
                  />
                </div>
              ) : (
                <p
                  className="text-[17px] leading-relaxed text-[#3a2a1f]"
                  style={{ fontFamily: 'Georgia, "Songti SC", serif' }}
                >
                  {question}
                </p>
              )}
            </div>
          </section>

          <section className="bg-white/70 border border-[#e8d6c8] rounded-2xl p-4 flex flex-col">
            <h3 className="text-xs uppercase tracking-wider text-[#b9a597] mb-2">
              在这里慢慢写
            </h3>
            <textarea
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="想到什么写什么……不写也没关系"
              className="w-full flex-1 min-h-[220px] resize-none bg-transparent text-[15px] leading-relaxed text-[#3a2a1f] placeholder:text-[#b9a597] outline-none"
            />
            <button
              onClick={finish}
              disabled={saving}
              className="mt-3 w-full h-12 rounded-full bg-[#3a2a1f] text-[#FFF5F0] font-medium text-[15px] hover:bg-[#2a1d14] active:scale-[0.99] transition-all"
            >
              {saving ? "保存中…" : "完成"}
            </button>
          </section>
        </main>
      )}
    </div>
  );
};

export default Reflect;
