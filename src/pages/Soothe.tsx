// 5.0 - 安抚模式：一句话 + 自动返回
// 打开即显示，5 秒后自动回首页（用户也可手动留下/离开）
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { local as supabase } from "@/lib/local";
import { getAnonymousUserId } from "@/lib/anon";

const LINES = [
  "休息也是可以的。",
  "今天什么都不做也没关系。",
  "你不需要一直努力。",
  "停下来，也是前进的一部分。",
  "你已经撑了很久了。",
  "把肩膀放下来。",
  "存在本身就够了。",
  "明天再说，也行。",
  "你不必证明什么。",
  "深呼吸，吸——呼——",
];

const Soothe = () => {
  const navigate = useNavigate();
  const [line] = useState(() => LINES[Math.floor(Math.random() * LINES.length)]);
  const [paused, setPaused] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    void supabase
      .from("sessions")
      .insert({
        anonymous_user_id: getAnonymousUserId(),
        emotion_category: "heavy",
        ended_at_stage: "rest",
        action_text: line,
      })
      .then(() => {});
    timer.current = window.setTimeout(() => {
      if (!paused) navigate("/", { replace: true });
    }, 5500);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stay = () => {
    setPaused(true);
    if (timer.current) window.clearTimeout(timer.current);
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-8 text-center cursor-pointer"
      style={{
        background:
          "radial-gradient(ellipse at 50% 40%, #fff5ec 0%, #f4e3d2 60%, #e8d0b8 100%)",
      }}
      onClick={stay}
    >
      <div className="w-full px-6">
        <p
          className="text-[26px] leading-relaxed text-[#3a2a1f] animate-fade-in"
          style={{ fontFamily: 'Georgia, "Songti SC", serif' }}
        >
          {line}
        </p>
        <p className="mt-12 text-xs text-[#b9a597]">
          {paused ? "想坐多久都行。" : "5 秒后自动回去 · 点屏幕可以多待一会儿"}
        </p>
        {paused && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate("/", { replace: true });
            }}
            className="mt-8 px-8 h-10 rounded-full bg-white/70 border border-[#e8d6c8] text-[#7a5a44] text-sm hover:bg-white"
          >
            好了，回去
          </button>
        )}
      </div>
    </div>
  );
};

export default Soothe;
