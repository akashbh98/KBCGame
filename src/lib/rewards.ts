export const REWARD_PRESETS = [
  "1 Pack of Chips",
  "Biscuits",
  "Biopellets",
  "100-Year Assurance Platform Subscription",
  "Toffee",
  "Chocolate Bar",
  "Samosa Party",
  "Ice Cream Tub",
  "Movie Ticket",
  "Homework Pass",
  "Pizza Night",
  "Golden Trophy",
  "Bragging Rights for a Year",
  "₹100 Cash",
  "₹500 Cash",
  "₹1,000 Cash",
  "₹1 Crore (Monopoly Money)",
];

export const DEFAULT_REWARDS_15 = [
  "Toffee",
  "1 Pack of Chips",
  "Biscuits",
  "Chocolate Bar",
  "Samosa Party",
  "Biopellets",
  "Ice Cream Tub",
  "Movie Ticket",
  "₹500 Cash",
  "100-Year Assurance Platform Subscription",
  "Pizza Night",
  "₹1,000 Cash",
  "Weekend Gaming Pass",
  "Golden Trophy",
  "₹1 Crore (Monopoly Money)",
];

export const DEFAULT_REWARDS_12 = [
  "Toffee",
  "1 Pack of Chips",
  "Biscuits",
  "Samosa Party",
  "Biopellets",
  "Ice Cream Tub",
  "Movie Ticket",
  "100-Year Assurance Platform Subscription",
  "Pizza Night",
  "₹1,000 Cash",
  "Golden Trophy",
  "₹1 Crore (Monopoly Money)",
];

export const CASH_REWARDS_15 = [
  "₹1,000", "₹2,000", "₹3,000", "₹5,000", "₹10,000",
  "₹20,000", "₹40,000", "₹80,000", "₹1,60,000", "₹3,20,000",
  "₹6,40,000", "₹12,50,000", "₹25,00,000", "₹50,00,000", "₹1 Crore",
];

export const CASH_REWARDS_12 = [
  "₹1,000", "₹2,000", "₹5,000", "₹10,000", "₹20,000", "₹40,000",
  "₹80,000", "₹3,20,000", "₹6,40,000", "₹12,50,000", "₹50,00,000", "₹1 Crore",
];

export function defaultRewards(levels: 12 | 15): string[] {
  return levels === 15 ? [...DEFAULT_REWARDS_15] : [...DEFAULT_REWARDS_12];
}

export function defaultSafeHavens(levels: 12 | 15): number[] {
  return levels === 15 ? [4, 9] : [3, 7];
}

/** Prize when the contestant answers wrong at `level` (0-based). */
export function prizeOnWrong(level: number, rewards: string[], safeHavens: number[]): string | null {
  const reached = safeHavens.filter((s) => s < level).sort((a, b) => b - a)[0];
  return reached === undefined ? null : rewards[reached];
}

/** Prize when walking away before answering `level` (0-based). */
export function prizeOnWalk(level: number, rewards: string[]): string | null {
  return level > 0 ? rewards[level - 1] : null;
}
