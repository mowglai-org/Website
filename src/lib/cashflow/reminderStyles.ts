import { ReminderColor } from "./math";

export function reminderRowClasses(color: ReminderColor, isDark: boolean): string {
    if (color === "red") {
        return isDark
            ? "bg-red-500/[0.12] border-l-4 border-l-red-500"
            : "bg-red-50/90 border-l-4 border-l-red-500";
    }
    if (color === "orange") {
        return isDark
            ? "bg-orange-500/[0.10] border-l-4 border-l-orange-500"
            : "bg-orange-50/90 border-l-4 border-l-orange-500";
    }
    return isDark ? "hover:bg-white/[0.03]" : "hover:bg-black/[0.02]";
}

export function reminderNameClasses(color: ReminderColor, isDark: boolean): string {
    if (color === "red") return isDark ? "text-red-300" : "text-red-700";
    if (color === "orange") return isDark ? "text-orange-300" : "text-orange-700";
    return isDark ? "text-[#e8eaed]" : "text-[#202124]";
}
