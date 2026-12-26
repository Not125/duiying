// 说一说 - 回合制对话
// 第一句关键词判断:
//   - 命中"怀疑/不够/比不过/差..." -> 走自我怀疑诊断分支(直接给三类)
//   - 否则 -> 多轮共情发泄,前 3 轮 AI 只共情,第 3 轮后浮现"想看看怎么办吗"
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Send } from "lucide-react";
import { local as supabase } from "@/lib/local";
import { getAnonymousUserId } from "@/lib/anon";
import { toast } from "sonner";

type Msg = { role: "user" | "ai"; content: string };

// 情绪仅用于记录，不决定回应路径；每轮由模型理解需求。
type Category = "doubt" | "grievance" | "anger" | "fuzzy" | "lonely" | "joy" | "unknown";
function detectCategory(text: string): Category {
  if (/孤独|想念|怀念|知音/.test(text)) return "lonely";
  if (/开心|幸福|好美|喜悦/.test(text)) return "joy";
  if (/怀疑自己|不够|比不过|没价值/.test(text)) return "doubt";
  if (/委屈|冤枉|被误解/.test(text)) return "grievance";
  if (/烦躁|乱糟糟|说不清/.test(text)) return "fuzzy";
  if (/愤怒|生气|气死/.test(text)) return "anger";
  return "unknown";
}

const Talk = () => {
  const navigate = useNavigate();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [allowLiterature, setAllowLiterature] = useState(true);
  const [category, setCategory] = useState<Category | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [doubtBuckets, setDoubtBuckets] = useState<string[] | null>(null);
  const [doubtAdvice, setDoubtAdvice] = useState<string | null>(null);
  const sessionRowId = useRef<string | null>(null);
  const ventRowId = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 用户发言计数(决定何时浮现"想看看怎么办")
  const userTurns = msgs.filter((m) => m.role === "user").length;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 1e9, behavior: "smooth" });
  }, [msgs, doubtBuckets, doubtAdvice, showOptions]);

  // 从首页带过来的种子文本 + 强制情绪分类
  useEffect(() => {
    const seed = sessionStorage.getItem("xinguang_seed_text");
    const forcedCat = sessionStorage.getItem("xinguang_seed_category") as Category | null;
    if (forcedCat) {
      setCategory(forcedCat);
      sessionStorage.removeItem("xinguang_seed_category");
    }
    if (seed) {
      setInput(seed);
      sessionStorage.removeItem("xinguang_seed_text");
      setTimeout(() => {
        const ta = document.querySelector("textarea");
        if (ta) {
          ta.focus();
          (ta as HTMLTextAreaElement).setSelectionRange(seed.length, seed.length);
        }
      }, 50);
    }
  }, []);

  // 创建一行 sessions 用于时光轴
  const ensureSession = async (firstText: string, cat: string) => {
    if (sessionRowId.current) return;
    const { data } = await supabase
      .from("sessions")
      .insert({
        anonymous_user_id: getAnonymousUserId(),
        venting_text: firstText,
        emotion_category: cat,
      })
      .select("id")
      .single();
    if (data) sessionRowId.current = data.id;
  };

  // 创建/更新 vent_sessions 多轮对话存档
  const persistVent = async (allMsgs: Msg[], cat: string) => {
    if (!ventRowId.current) {
      const { data } = await supabase
        .from("vent_sessions")
        .insert({
          anonymous_user_id: getAnonymousUserId(),
          category: cat,
          messages: allMsgs,
        })
        .select("id")
        .single();
      if (data) ventRowId.current = data.id;
    } else {
      await supabase
        .from("vent_sessions")
        .update({ messages: allMsgs })
        .eq("id", ventRowId.current);
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setSending(true);

    const isFirst = msgs.length === 0;
    // 优先使用首页预设的情绪分类；未预设则从首句关键词猜
    const cat: Category = (isFirst && category) || detectCategory(text);
    setCategory(cat);

    const newMsgs: Msg[] = [...msgs, { role: "user", content: text }];
    setMsgs(newMsgs);

    try {
      setShowOptions(false);
      await ensureSession(text, cat);

      {
        // 多轮共情(愤怒/委屈,以及怀疑后续的对话)
        const history = newMsgs.slice(0, -1).map((m) => ({
          role: m.role,
          content: m.content,
        }));
        const { data, error } = await supabase.functions.invoke("ai-companion", {
          body: {
            mode: "adaptive_reply",
            allow_literature: allowLiterature,
            vent_history: history,
            latest_vent: text,
          },
        });
        if (error) throw error;
        const reply = (data as any)?.content?.trim();
        if (!reply || /\uFFFD|锟斤拷/.test(reply)) throw new Error("回应编码异常");
        const next: Msg[] = [...newMsgs, { role: "ai", content: reply }];
        setMsgs(next);
        await persistVent(next, cat);

        // 第 3 轮起,浮现"想看看怎么办吗"
        if (!(data as any)?.safety && next.filter((m) => m.role === "user").length >= 3) {
          setShowOptions(true);
        }
      }
    } catch (e: any) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "本地回应失败，请重试");
      // 回滚 user 这条
      setMsgs(msgs);
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const pickDoubtBucket = async (b: string) => {
    setSending(true);
    const newMsgs: Msg[] = [...msgs, { role: "user", content: b }];
    setMsgs(newMsgs);
    try {
      const { data, error } = await supabase.functions.invoke("ai-companion", {
        body: { mode: "doubt_micro_advice", focus_choice: b },
      });
      if (error) throw error;
      const advice =
        (data as any)?.content?.trim() ?? "今天只关注这一个,其他的先存着。";
      const aiText = `好。那今天我们先只看这一个。其他的先存着。\n\n${advice}`;
      const next: Msg[] = [...newMsgs, { role: "ai", content: aiText }];
      setMsgs(next);
      setDoubtAdvice(advice);
      setDoubtBuckets(null);
      await persistVent(next, category ?? "doubt");
    } catch (e) {
      console.error(e);
      toast.error("再试一次");
    } finally {
      setSending(false);
    }
  };

  const continueChat = () => setShowOptions(false);

  const giveSolutions = async () => {
    setShowOptions(false);
    setSending(true);
    try {
      const ventText = msgs
        .filter((m) => m.role === "user")
        .map((m) => m.content)
        .join("\n");
      const { data, error } = await supabase.functions.invoke("ai-companion", {
        body: { mode: "solutions", venting_text: ventText },
      });
      if (error) throw error;
      const sols: string[] = (data as any)?.solutions ?? [];
      const aiText = `今天可以先做点小的:\n${sols.map((s, i) => `${i + 1}. ${s}`).join("\n")}`;
      const next: Msg[] = [...msgs, { role: "ai", content: aiText }];
      setMsgs(next);
      await persistVent(next, category ?? "unknown");
    } catch (e) {
      console.error(e);
      toast.error("再试一次");
    } finally {
      setSending(false);
    }
  };

  const goWrite = () => {
    // 把现有发泄内容暂存到 sessions,然后跳到梳理
    finish("reflect", true).then(() => navigate("/reflect"));
  };

  const finish = async (stage = "talk", silent = false) => {
    if (sessionRowId.current) {
      await supabase
        .from("sessions")
        .update({
          ended_at_stage: stage,
          ai_confirmation:
            msgs.find((m) => m.role === "ai")?.content?.slice(0, 60) ?? null,
        })
        .eq("id", sessionRowId.current);
    }
    if (!silent) {
      toast.success("说出来,本身就是一步。");
      navigate("/", { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF5F0] text-[#3a2a1f] flex flex-col">
      <header className="px-5 pt-5 w-full flex items-center justify-between">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 text-sm text-[#7a5a44]/70 hover:text-[#7a5a44]"
        >
          <ArrowLeft className="w-4 h-4" /> 返回
        </button>
        <button className="text-xs text-[#7a5a44]" onClick={() => navigate("/lab")}>回应实验台</button>
      </header>

      <main className="flex-1 w-full px-5 pt-4 pb-3 flex flex-col">
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto space-y-3 pr-1"
        >
          {msgs.length === 0 && (
            <div className="text-center pt-16 px-4">
              <p
                className="text-[20px] text-[#3a2a1f]/85 leading-relaxed"
                style={{ fontFamily: 'Georgia, "Songti SC", serif' }}
              >
                我在听。
              </p>
              <p className="text-sm text-[#b9a597] mt-2">
                想说什么就说,不用整齐。
              </p>
            </div>
          )}
          {msgs.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-[#3a2a1f] text-[#FFF5F0]"
                    : "bg-white border border-[#e8d6c8] text-[#3a2a1f]"
                }`}
                style={
                  m.role === "ai"
                    ? { fontFamily: 'Georgia, "Songti SC", serif' }
                    : undefined
                }
              >
                {m.content}
              </div>
            </div>
          ))}

          {/* 怀疑分支:三个 bucket 按钮 */}
          {doubtBuckets && doubtBuckets.length > 0 && (
            <div className="flex flex-col gap-2 pt-1 animate-fade-in">
              {doubtBuckets.map((b) => (
                <button
                  key={b}
                  disabled={sending}
                  onClick={() => pickDoubtBucket(b)}
                  className="text-left px-4 py-3 rounded-2xl bg-[#fff8f2] border border-[#e8d6c8] text-[14px] text-[#3a2a1f] hover:border-[#d4a888] active:scale-[0.99] transition-all"
                >
                  {b}
                </button>
              ))}
            </div>
          )}

          {/* 多轮共情后:四选项 */}
          {showOptions && !doubtBuckets && (
            <div className="grid grid-cols-2 gap-2 pt-2 animate-fade-in">
              <button
                onClick={continueChat}
                className="px-3 py-2.5 rounded-xl bg-white border border-[#e8d6c8] text-[13px] text-[#3a2a1f] hover:border-[#d4a888]"
              >
                再聊聊
              </button>
              <button
                onClick={giveSolutions}
                disabled={sending}
                className="px-3 py-2.5 rounded-xl bg-white border border-[#e8d6c8] text-[13px] text-[#3a2a1f] hover:border-[#d4a888]"
              >
                给点小建议
              </button>
              <button
                onClick={goWrite}
                className="px-3 py-2.5 rounded-xl bg-white border border-[#e8d6c8] text-[13px] text-[#3a2a1f] hover:border-[#d4a888]"
              >
                写下来
              </button>
              <button
                onClick={() => finish("talk")}
                className="px-3 py-2.5 rounded-xl bg-[#3a2a1f] text-[#FFF5F0] text-[13px]"
              >
                今天就到这
              </button>
            </div>
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="bg-white border border-[#e8d6c8] rounded-2xl px-4 py-3 flex gap-1.5">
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
            </div>
          )}
        </div>

        <label className="mt-3 text-xs text-[#7a5a44] flex items-center gap-2">
          <input type="checkbox" checked={allowLiterature} onChange={e => setAllowLiterature(e.target.checked)} />
          允许适时推荐诗句（可随时关闭）
        </label>
        {/* 输入区 */}
        {!doubtBuckets && (
          <div className="mt-3 flex gap-2 items-end">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              rows={1}
              placeholder="想到什么写什么…"
              className="flex-1 resize-none bg-white border border-[#e8d6c8] rounded-2xl px-4 py-3 text-[15px] text-[#3a2a1f] placeholder:text-[#b9a597] outline-none focus:border-[#d4a888] max-h-32"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || sending}
              className="w-11 h-11 rounded-full bg-[#3a2a1f] text-[#FFF5F0] flex items-center justify-center disabled:bg-[#e8d6c8] disabled:text-[#b9a597] active:scale-95 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        )}

        {msgs.length > 0 && !showOptions && !doubtBuckets && (
          <button
            onClick={() => finish("talk")}
            className="mt-2 text-xs text-[#b9a597] hover:text-[#7a5a44] self-center"
          >
            今天就到这
          </button>
        )}
      </main>
    </div>
  );
};

export default Talk;
