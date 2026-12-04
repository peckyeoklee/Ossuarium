// The Necromancer's lines: short, dry, a little wry. Digits for numbers. No time words: there is no deadline here.
import { formatDollars } from "../../../core/index";
import type { Summary } from "./manual";

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export const say = {
  pick: "Show me a costume and I'll take it apart. Then I'll hand you the manual for putting it back together.",
  reading: "Looking it over.",
  confirm: (parts: number, unsure: number) =>
    unsure === 0 ? `I count ${n(parts, "part")}. All clear.` : `I count ${n(parts, "part")}. ${unsure === 1 ? "One of them I can't vouch for" : `${unsure} of them I can't vouch for`}. Your call.`,
  choose: "Two questions, then the manual. What can your hands do, and what can you spend?",
  noReader: "I can't reach a reader from here, so I can't read your own photo yet. Pick one of mine and you'll see the whole thing.",
  needKey: "This copy of me has no reader key. Lend me your own OpenRouter key and I'll read your photo, or pick one of mine.",
  keyRefused: "That key didn't work, so I couldn't look at your photo. Check it and paste it again, or pick one of mine.",
  readFailed: "That photo didn't read cleanly. Try another, or pick one of mine.",
  manual(s: Summary): string {
    const missing = s.counts.missing ? ` ${n(s.counts.missing, "part")} still has no way in; it's marked Missing.` : "";
    if (s.overBudget !== undefined && s.overBudget > 0) {
      return `${formatDollars(s.overBudget)} over budget. Mark what you already own, or switch a part to Make it.${missing}`;
    }
    const under = s.overBudget !== undefined ? `, ${formatDollars(-s.overBudget)} under budget` : "";
    return `Here's your manual. ${formatDollars(s.total)} all in${under}.${missing}`;
  },
};
