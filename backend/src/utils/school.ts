import crypto from 'node:crypto';

export const SUBJECTS = [
  'Maths',
  'Science',
  'English',
  'History',
  'Art',
  'Geography',
  'PE',
] as const;

export const letter = (score: number | null | undefined): string => {
  if (score == null) return '–';
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
};

export const isoDay = (d = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function isWeekday(dayStr: string): boolean {
  const day = new Date(`${dayStr}T12:00:00`).getDay();
  return day >= 1 && day <= 5;
}

export function latestSchoolDay(ref = new Date()): string {
  const d = new Date(ref);
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() - 1);
  }
  return isoDay(d);
}

export function generateOneTimePassword(): string {
  const words = ['birch', 'cedar', 'maple', 'river', 'stone', 'spark', 'brook', 'crest'];
  const w1 = words[crypto.randomInt(words.length)];
  const num = crypto.randomInt(100, 999);
  return `${w1}-${num}`;
}
