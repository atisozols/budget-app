import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-EU", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format(amount);
}

export const DEFAULT_CATEGORIES = [
  {
    name: "Rent",
    emoji: "🏠",
    color: "#6366f1",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Groceries",
    emoji: "🛒",
    color: "#22c55e",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Car Sharing",
    emoji: "🚗",
    color: "#3b82f6",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Mobilly",
    emoji: "🅿️",
    color: "#2563eb",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Gas",
    emoji: "⛽",
    color: "#0ea5e9",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Utilities",
    emoji: "💡",
    color: "#8b5cf6",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Insurance",
    emoji: "🛡️",
    color: "#0ea5e9",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Phone & Internet",
    emoji: "📱",
    color: "#06b6d4",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Dining Out",
    emoji: "🍽️",
    color: "#f59e0b",
    type: "expense" as const,
    budgetType: "wants" as const,
  },
  {
    name: "Entertainment",
    emoji: "🎬",
    color: "#ec4899",
    type: "expense" as const,
    budgetType: "wants" as const,
  },
  {
    name: "Shopping",
    emoji: "🛍️",
    color: "#f97316",
    type: "expense" as const,
    budgetType: "wants" as const,
  },
  {
    name: "Subscriptions",
    emoji: "📺",
    color: "#a855f7",
    type: "expense" as const,
    budgetType: "wants" as const,
  },
  {
    name: "Health",
    emoji: "💊",
    color: "#14b8a6",
    type: "expense" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Education",
    emoji: "📚",
    color: "#84cc16",
    type: "expense" as const,
    budgetType: "wants" as const,
  },
  {
    name: "Investments",
    emoji: "📈",
    color: "#10b981",
    type: "expense" as const,
    budgetType: "wants" as const,
  },
  {
    name: "Taxes",
    emoji: "🏛️",
    color: "#f97316",
    type: "expense" as const,
    budgetType: "obligations" as const,
    isTax: true,
  },
  {
    name: "Freelance",
    emoji: "💻",
    color: "#6366f1",
    type: "income" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Salary",
    emoji: "💼",
    color: "#22c55e",
    type: "income" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Contract Work",
    emoji: "📝",
    color: "#3b82f6",
    type: "income" as const,
    budgetType: "needs" as const,
  },
  {
    name: "Other Income",
    emoji: "💵",
    color: "#f59e0b",
    type: "income" as const,
    budgetType: "needs" as const,
  }, // budgetType on income is ignored — only used for expenses
];
