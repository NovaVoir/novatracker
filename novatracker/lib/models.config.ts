// ─────────────────────────────────────────────────────────────────────────────
// Central model configuration — edit this file to add/remove models.
// Every page that needs model data imports from here.
// ─────────────────────────────────────────────────────────────────────────────

export type DealType = 'split' | 'salary'

export type PlatformSlug =
  | 'onlyfans_1st'
  | 'onlyfans_2nd'
  | 'onlyfans_3rd'
  | 'fansly_1st'
  | 'fansly_2nd'
  | 'fansly_3rd'

export interface ModelConfig {
  name: string
  parentModel?: string
  accountLabel?: string
  deal: { type: 'salary'; amount: number } | { type: 'split'; ofMain: number; of2nd: number; of3rd?: number; fansly: number; fansly2nd?: number; fansly3rd?: number }
  accountSlots: number
  color: string
  platforms: PlatformSlug[]
}

export const MODELS: ModelConfig[] = [
  // ── Main accounts ────────────────────────────────────────────────────────────
  {
    name: 'Lily',
    deal: { type: 'split', ofMain: 0.50, of2nd: 0.50, fansly: 0.60 },
    accountSlots: 2,
    color: '#A855F7',
    platforms: ['onlyfans_1st', 'fansly_1st', 'fansly_2nd'],
  },
  {
    name: 'Emily',
    deal: { type: 'split', ofMain: 0.50, of2nd: 0.50, fansly: 0.50 },
    accountSlots: 2,
    color: '#3B82F6',
    platforms: ['onlyfans_1st', 'fansly_1st'],
  },
  {
    name: 'Sabrina',
    deal: { type: 'salary', amount: 1050 },
    accountSlots: 2,
    color: '#FF6B00',
    platforms: ['onlyfans_1st', 'fansly_1st', 'fansly_2nd', 'fansly_3rd'],
  },
  {
    name: 'Julia',
    deal: { type: 'salary', amount: 700 },
    accountSlots: 2,
    color: '#22C55E',
    platforms: ['onlyfans_1st', 'fansly_1st'],
  },
  {
    name: 'Yasmin',
    deal: { type: 'salary', amount: 1500 },
    accountSlots: 1,
    color: '#84CC16',
    platforms: ['onlyfans_1st', 'onlyfans_2nd', 'fansly_2nd'],
  },
  {
    name: 'Mia',
    deal: { type: 'salary', amount: 650 },
    accountSlots: 2,
    color: '#EF4444',
    platforms: ['onlyfans_1st', 'fansly_1st'],
  },
  {
    name: 'Olivia',
    deal: { type: 'salary', amount: 900 },
    accountSlots: 2,
    color: '#06B6D4',
    platforms: ['onlyfans_1st', 'fansly_1st'],
  },
  {
    name: 'Rosa',
    deal: { type: 'salary', amount: 800 },
    accountSlots: 2,
    color: '#EC4899',
    platforms: ['onlyfans_1st', 'fansly_1st'],
  },
  {
    name: 'Luna',
    deal: { type: 'salary', amount: 1000 },
    accountSlots: 2,
    color: '#F59E0B',
    platforms: ['onlyfans_1st', 'fansly_1st'],
  },
  {
    name: 'Madison',
    deal: { type: 'split', ofMain: 0.80, of2nd: 0.80, fansly: 0.80 },
    accountSlots: 1,
    color: '#0EA5E9',
    platforms: ['fansly_1st'],
  },

  // ── 2nd / 3rd accounts ───────────────────────────────────────────────────────
  {
    name: 'Rina',
    parentModel: 'Sabrina',
    accountLabel: 'OnlyFans (Will)',
    deal: { type: 'split', ofMain: 1.00, of2nd: 0.40, fansly: 0.40 },
    accountSlots: 1,
    color: '#14B8A6',
    platforms: ['onlyfans_2nd'],
  },
  {
    name: 'Yasmin Shami',
    parentModel: 'Yasmin',
    accountLabel: '2nd account',
    deal: { type: 'salary', amount: 0 },
    accountSlots: 1,
    color: '#F43F5E',
    platforms: ['onlyfans_1st'],
  },
  {
    name: 'Amira',
    parentModel: 'Mia',
    accountLabel: '2nd account',
    deal: { type: 'salary', amount: 0 },
    accountSlots: 1,
    color: '#FB923C',
    platforms: ['onlyfans_1st'],
  },
  {
    name: 'Ami',
    parentModel: 'Mia',
    accountLabel: '3rd account',
    deal: { type: 'salary', amount: 0 },
    accountSlots: 1,
    color: '#FBBF24',
    platforms: ['onlyfans_1st'],
  },
  {
    name: 'Rosie',
    parentModel: 'Rosa',
    accountLabel: '2nd account',
    deal: { type: 'salary', amount: 0 },
    accountSlots: 1,
    color: '#F472B6',
    platforms: ['onlyfans_1st'],
  },
  {
    name: 'Rose',
    parentModel: 'Rosa',
    accountLabel: '3rd account',
    deal: { type: 'salary', amount: 0 },
    accountSlots: 1,
    color: '#FB7185',
    platforms: ['onlyfans_1st'],
  },
]

// ── Derived helpers ───────────────────────────────────────────────────────────

export const MODEL_NAMES = MODELS.map(m => m.name)

export const TOTAL_ACCOUNTS = MODELS.reduce((s, m) => s + m.accountSlots, 0)

export const MODEL_BY_NAME = Object.fromEntries(MODELS.map(m => [m.name, m]))

export const MODEL_COLORS = Object.fromEntries(MODELS.map(m => [m.name, m.color]))

export const MODEL_ACCOUNT_SLOTS = Object.fromEntries(MODELS.map(m => [m.name, m.accountSlots]))

// ── Platform display helpers (shared across pages) ────────────────────────────

export const PLATFORM_LABELS: Record<string, string> = {
  onlyfans_1st: 'OnlyFans 1st',
  onlyfans_2nd: 'OnlyFans 2nd',
  onlyfans_3rd: 'OnlyFans 3rd',
  fansly_1st:   'Fansly 1st',
  fansly_2nd:   'Fansly 2nd',
  fansly_3rd:   'Fansly 3rd',
}

export const PLATFORM_COLORS: Record<string, string> = {
  onlyfans_1st: '#00AFF0',
  onlyfans_2nd: '#9333EA',
  onlyfans_3rd: '#6366F1',
  fansly_1st:   '#FF3EA5',
  fansly_2nd:   '#F59E0B',
  fansly_3rd:   '#22C55E',
}

export const ALL_PLATFORM_SLUGS: PlatformSlug[] = [
  'onlyfans_1st', 'onlyfans_2nd', 'onlyfans_3rd',
  'fansly_1st', 'fansly_2nd', 'fansly_3rd',
]

// One-off monthly salary overrides — keyed by 'YYYY-MM', then model name → override amount
export const SALARY_MONTHLY_OVERRIDES: Record<string, Record<string, number>> = {
  '2026-07': { Mia: 0, Olivia: 700 },
}

export function getMonthSalary(primaryModel: string, monthKey: string, defaultAmount: number): number {
  return SALARY_MONTHLY_OVERRIDES[monthKey]?.[primaryModel] ?? defaultAmount
}
