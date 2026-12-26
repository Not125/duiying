// 对影 - 当前会话工具(精简版,流程内不再依赖跨页 sessionId)
const KEY = "xinguang_current_session_id";

export function setCurrentSessionId(id: string) {
  sessionStorage.setItem(KEY, id);
}
export function getCurrentSessionId(): string | null {
  return sessionStorage.getItem(KEY);
}
export function clearCurrentSessionId() {
  sessionStorage.removeItem(KEY);
}

// 时光轴 / 流程内显示用的分类元数据
export const CATEGORY_META: Record<
  string,
  { emoji: string; name: string }
> = {
  // 新四入口
  anger: { emoji: "⚡️", name: "生气" },
  grievance: { emoji: "💧", name: "委屈" },
  doubt: { emoji: "🌀", name: "自我怀疑" },
  fuzzy: { emoji: "🌫️", name: "烦躁" },
  quiet: { emoji: "🌙", name: "孤独" },
  heavy: { emoji: "🪨", name: "疲惫" },
  // 兼容旧值
  wave: { emoji: "⚡️", name: "波动" },
};
