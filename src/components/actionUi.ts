import {
  Award,
  BookOpenCheck,
  CircleHelp,
  CornerUpLeft,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";
import type { TutorAction } from "@/core/types";

/**
 * Shared visual tokens for tutor actions used across RunPath and TutorMessage.
 */
export const ACTION_UI: Record<
  TutorAction,
  { label: string; Icon: LucideIcon; chip: string; bar: string }
> = {
  HINT_1: {
    label: "Hint 1 of 2",
    Icon: Lightbulb,
    chip: "border-amber-400/30 bg-amber-400/10 text-amber-200",
    bar: "before:bg-amber-400",
  },
  HINT_2: {
    label: "Hint 2 of 2",
    Icon: Lightbulb,
    chip: "border-amber-400/30 bg-amber-400/10 text-amber-200",
    bar: "before:bg-amber-400",
  },
  CLARIFY: {
    label: "Clarifying question",
    Icon: CircleHelp,
    chip: "border-sky-400/30 bg-sky-400/10 text-sky-200",
    bar: "before:bg-sky-400",
  },
  REDIRECT: {
    label: "Redirect · no hint used",
    Icon: CornerUpLeft,
    chip: "border-white/15 bg-white/5 text-fg-2",
    bar: "before:bg-slate-400",
  },
  SUMMARY: {
    label: "Summary",
    Icon: Award,
    chip: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
    bar: "before:bg-emerald-400",
  },
  REVEAL_AND_SUMMARY: {
    label: "Worked solution",
    Icon: BookOpenCheck,
    chip: "border-violet-400/30 bg-violet-400/10 text-violet-200",
    bar: "before:bg-violet-400",
  },
};
