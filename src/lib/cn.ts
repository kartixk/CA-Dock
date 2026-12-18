import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the custom font sizes so they are not mistaken for colours.
const merge = extendTailwindMerge({
  extend: { theme: { text: ["label", "xs", "sm", "base", "md", "title", "stat"] } },
});

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}
