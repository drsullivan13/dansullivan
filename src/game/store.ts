export interface Score { name: string; score: number; sector: number; loop: number; diff: number; when: string }
export interface Save {
  options: { music: number; sfx: number; crt: boolean; flashes: boolean; shake: boolean; autofire: boolean };
  difficulty: number; reached: number; cleared: number[]; initials: string; scores: Score[]; daily: { day: string; best: number } | null; runs: number;
}
const KEY = "hotfix.v1";

export function load(calm: boolean, touch: boolean): Save {
  const base: Save = {
    options: { music: 0.7, sfx: 0.8, crt: true, flashes: !calm, shake: !calm, autofire: touch },
    difficulty: 1, reached: 1, cleared: [], initials: "", scores: [], daily: null, runs: 0,
  };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s) return { ...base, ...s, options: { ...base.options, ...s.options } };
  } catch { /* private mode or a corrupt save: start fresh */ }
  return base;
}
export function save(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* nowhere to put it */ } }

export function rank(s: Save, score: number) { return score > 0 ? s.scores.filter((x) => x.score >= score).length : 99; }
export function addScore(s: Save, e: Score) { s.scores = [...s.scores, e].sort((a, b) => b.score - a.score).slice(0, 8); }
