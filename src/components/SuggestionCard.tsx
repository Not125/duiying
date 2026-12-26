import { Checkbox } from "@/components/ui/checkbox";
import { 
  Sparkles, 
  Heart, 
  Brain, 
  Users, 
  Leaf 
} from "lucide-react";

interface SuggestionCardProps {
  suggestion: {
    id: string;
    suggestion_text: string;
    category: string;
    is_completed: boolean;
  };
  onToggle: (completed: boolean) => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  mindfulness: <Sparkles className="h-4 w-4" />,
  action: <Heart className="h-4 w-4" />,
  reflection: <Brain className="h-4 w-4" />,
  connection: <Users className="h-4 w-4" />,
  "self-care": <Leaf className="h-4 w-4" />,
};

const CATEGORY_COLORS: Record<string, string> = {
  mindfulness: "bg-primary/10 text-primary",
  action: "bg-success/10 text-success",
  reflection: "bg-accent text-accent-foreground",
  connection: "bg-secondary text-secondary-foreground",
  "self-care": "bg-warning/10 text-warning",
};

const SuggestionCard = ({ suggestion, onToggle }: SuggestionCardProps) => {
  const icon = CATEGORY_ICONS[suggestion.category] || <Sparkles className="h-4 w-4" />;
  const colorClass = CATEGORY_COLORS[suggestion.category] || "bg-secondary text-secondary-foreground";

  return (
    <div
      className={`group rounded-xl border border-border/50 bg-card p-4 transition-all ${
        suggestion.is_completed ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <Checkbox
          checked={suggestion.is_completed}
          onCheckedChange={(checked) => onToggle(!!checked)}
          className="mt-0.5"
        />
        <div className="flex-1">
          <p
            className={`text-sm text-foreground leading-relaxed ${
              suggestion.is_completed ? "line-through" : ""
            }`}
          >
            {suggestion.suggestion_text}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${colorClass}`}
            >
              {icon}
              <span className="capitalize">{suggestion.category}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuggestionCard;
