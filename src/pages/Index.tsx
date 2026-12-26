// 对影 5.0 - 零决策入口
// 用户进来只看到一个输入框：
//   - 开始打字 → 跳到 /talk(对话模式)
//   - 10 秒无任何操作(没动鼠标/没敲键盘/没碰输入框) → 自动进入 /walk(被动陪伴)
//   - 点 😴 → /rest(一句话安抚)
//   - 点 "不知道怎么说?" → 展开四个情绪图标当作辅助入口
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, Send, Moon } from "lucide-react";

const SEED_KEY = "xinguang_seed_text";

const CAT_KEY = "xinguang_seed_category";

type HintCat = "grievance" | "anger" | "doubt" | "fuzzy";
const HINT_EMOTIONS: { emoji: string; label: string; seed: string; category: HintCat }[] = [
  { emoji: "💧", label: "委屈", seed: "我今天觉得很委屈，", category: "grievance" },
  { emoji: "⚡️", label: "愤怒", seed: "我现在特别愤怒，", category: "anger" },
  { emoji: "🌀", label: "自我怀疑", seed: "我又在怀疑自己是不是不够好，", category: "doubt" },
  { emoji: "🌫️", label: "烦躁", seed: "我心里乱糟糟的，说不清哪里不对，", category: "fuzzy" },
];

const IDLE_MS = 10_000;

const Index = () => {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [showHints, setShowHints] = useState(false);
  const idleTimer = useRef<number | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  // 重置无操作计时器
  const resetIdle = () => {
    if (idleTimer.current) window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      // 用户什么都没做，引导他去"待一会儿"
      navigate("/walk");
    }, IDLE_MS);
  };

  useEffect(() => {
    resetIdle();
    const onAny = () => resetIdle();
    window.addEventListener("pointerdown", onAny);
    window.addEventListener("keydown", onAny);
    return () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      window.removeEventListener("pointerdown", onAny);
      window.removeEventListener("keydown", onAny);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goTalk = (seed?: string, category?: HintCat) => {
    const t = (seed ?? text).trim();
    if (t) sessionStorage.setItem(SEED_KEY, t);
    else sessionStorage.removeItem(SEED_KEY);
    if (category) sessionStorage.setItem(CAT_KEY, category);
    else sessionStorage.removeItem(CAT_KEY);
    navigate("/talk");
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (text.trim()) goTalk();
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF5F0] text-[#3a2a1f] flex flex-col">
      <header className="px-5 pt-5 pb-2 flex items-center justify-between w-full">
        <div className="text-sm font-medium tracking-wide text-[#7a5a44]">对影</div>
        <button
          onClick={() => navigate("/timeline")}
          className="flex items-center gap-1 text-xs text-[#7a5a44]/70 hover:text-[#7a5a44] transition-colors"
        >
          <Clock className="w-4 h-4" /> 时光轴
        </button>
      </header>

      <main className="flex-1 w-full px-5 flex flex-col justify-center pb-24">
        {/* 品牌小灯 IP - 轻轻呼吸 */}
        <div className="flex justify-center mb-6 animate-fade-in">
          <svg width="72" height="80" viewBox="0 0 72 80" className="xg-lantern">
            <defs>
              <radialGradient id="lg" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#fff3d1" stopOpacity="1" />
                <stop offset="55%" stopColor="#f8d488" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#e8a24a" stopOpacity="0" />
              </radialGradient>
            </defs>
            <line x1="36" y1="4" x2="36" y2="14" stroke="#7a5a44" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="26" y="12" width="20" height="4" rx="1.5" fill="#7a5a44" />
            <ellipse cx="36" cy="44" rx="30" ry="30" fill="url(#lg)" className="xg-glow" />
            <path d="M22 22 Q22 18 26 18 L46 18 Q50 18 50 22 L50 56 Q50 62 44 64 L28 64 Q22 62 22 56 Z"
                  fill="#fff6e0" stroke="#c78a4a" strokeWidth="1.5" opacity="0.92" />
            <line x1="22" y1="30" x2="50" y2="30" stroke="#c78a4a" strokeWidth="0.8" opacity="0.6" />
            <line x1="22" y1="52" x2="50" y2="52" stroke="#c78a4a" strokeWidth="0.8" opacity="0.6" />
            <ellipse cx="36" cy="42" rx="6" ry="9" fill="#ffdc7a" className="xg-flame" />
            <ellipse cx="36" cy="44" rx="2.5" ry="4" fill="#fff8dc" />
            <path d="M28 66 Q36 70 44 66 L42 70 L30 70 Z" fill="#7a5a44" />
          </svg>
        </div>
        <p
          className="text-[26px] text-[#3a2a1f]/85 mb-2 leading-snug text-center"
          style={{ fontFamily: 'Georgia, "Songti SC", serif' }}
        >
          今天想聊聊什么?
        </p>
        <p className="text-sm text-[#b9a597] mb-6 text-center">想说什么都行，没说也没关系。</p>

        <style>{`
          @keyframes xg-breathe { 0%,100% { transform: scale(1); opacity: 0.9 } 50% { transform: scale(1.08); opacity: 1 } }
          @keyframes xg-flame { 0%,100% { transform: scale(1,1); } 50% { transform: scale(0.94, 1.06); } }
          .xg-lantern .xg-glow { transform-origin: 36px 44px; animation: xg-breathe 3.2s ease-in-out infinite; }
          .xg-lantern .xg-flame { transform-origin: 36px 44px; animation: xg-flame 1.6s ease-in-out infinite; }
        `}</style>

        <div className="bg-white border border-[#e8d6c8] rounded-2xl p-3 shadow-sm focus-within:border-[#d4a888] transition-colors">
          <textarea
            ref={taRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            rows={3}
            placeholder="今天想聊聊什么……"
            className="w-full resize-none bg-transparent text-[16px] text-[#3a2a1f] placeholder:text-[#b9a597] outline-none leading-relaxed"
          />
          <div className="flex items-center justify-between pt-1">
            <button
              onClick={() => setShowHints((s) => !s)}
              className="text-xs text-[#7a5a44] hover:text-[#3a2a1f] underline-offset-2 hover:underline transition-colors"
            >
              我不知道怎么说
            </button>
            <button
              onClick={() => goTalk()}
              disabled={!text.trim()}
              className="w-10 h-10 rounded-full bg-[#3a2a1f] text-[#FFF5F0] flex items-center justify-center disabled:bg-[#e8d6c8] disabled:text-[#b9a597] active:scale-95 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showHints && (
          <div className="mt-4 grid grid-cols-4 gap-2 animate-fade-in">
            {HINT_EMOTIONS.map((h) => (
              <button
                key={h.label}
                onClick={() => goTalk(h.seed, h.category)}
                className="flex flex-col items-center gap-1 py-3 rounded-xl bg-white/70 border border-[#e8d6c8] hover:border-[#d4a888] active:scale-95 transition-all"
              >
                <span className="text-2xl">{h.emoji}</span>
                <span className="text-[11px] text-[#7a5a44]">{h.label}</span>
              </button>
            ))}
          </div>
        )}

        <p className="mt-10 text-center text-xs text-[#b9a597]">
          这里没人会评判你 · 不动也行，会有人陪着
        </p>
      </main>

      {/* 安抚模式入口 */}
      <button
        onClick={() => navigate("/rest")}
        className="fixed bottom-6 right-6 w-12 h-12 rounded-full bg-white border border-[#e8d6c8] shadow-md flex items-center justify-center text-[#7a5a44] hover:border-[#d4a888] active:scale-95 transition-all"
        aria-label="什么都不想做"
      >
        <Moon className="w-5 h-5" />
      </button>
    </div>
  );
};

export default Index;
