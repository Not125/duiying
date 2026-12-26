import { format } from "date-fns";
import { ChevronRight, Heart } from "lucide-react";
import { CSSProperties } from "react";

interface EntryCardProps {
  entry: {
    id: string;
    content: string;
    mood_label: string | null;
    created_at: string;
    analysis?: {
      emotions: any[];
      intensity: number;
      risk_level: string;
    } | null;
  };
  onClick: () => void;
  style?: CSSProperties;
}

const EntryCard = ({ entry, onClick, style }: EntryCardProps) => {
  const getPreview = (content: string) => {
    const maxLength = 120;
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength).trim() + "...";
  };

  const getRiskIndicator = (riskLevel?: string) => {
    if (!riskLevel) return null;
    if (riskLevel === "low") return null;

    const colors: Record<string, string> = {
      medium: "bg-emotion-medium",
      high: "bg-emotion-high",
      critical: "bg-emotion-critical",
    };

    return (
      <span
        className={`h-2 w-2 rounded-full ${colors[riskLevel] || ""}`}
        title={`${riskLevel} intensity`}
      />
    );
  };

  return (
    <button
      onClick={onClick}
      className="group w-full rounded-2xl bg-card p-4 text-left shadow-sm border border-border/50 transition-all hover:shadow-md hover:border-border animate-fade-in"
      style={style}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {format(new Date(entry.created_at), "MMM d, h:mm a")}
            </span>
            {entry.mood_label && (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                <Heart className="h-2.5 w-2.5" />
                {entry.mood_label}
              </span>
            )}
            {getRiskIndicator(entry.analysis?.risk_level)}
          </div>

          {/* Content Preview */}
          <p className="text-sm text-foreground leading-relaxed line-clamp-3">
            {getPreview(entry.content)}
          </p>

          {/* Emotions Preview */}
          {entry.analysis?.emotions && entry.analysis.emotions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {entry.analysis.emotions.slice(0, 3).map((emotion: any, i: number) => (
                <span
                  key={i}
                  className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary"
                >
                  {emotion.name}
                </span>
              ))}
              {entry.analysis.emotions.length > 3 && (
                <span className="text-xs text-muted-foreground">
                  +{entry.analysis.emotions.length - 3} more
                </span>
              )}
            </div>
          )}
        </div>

        {/* Arrow */}
        <ChevronRight className="h-5 w-5 text-muted-foreground/50 flex-shrink-0 transition-transform group-hover:translate-x-1" />
      </div>
    </button>
  );
};

export default EntryCard;
