export function parseCommaTags(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (trimmed.length > 0 && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      result.push(trimmed);
    }
  }

  return result;
}

export function formatYearLabel(year: number): string {
  switch (year) {
    case 1:
      return '1st Year';
    case 2:
      return '2nd Year';
    case 3:
      return '3rd Year';
    case 4:
      return '4th Year';
    case 5:
      return '5th Year / PG';
    default:
      return `Year ${year}`;
  }
}

export function formatAchievementCategory(cat: string): string {
  switch (cat) {
    case 'HACKATHON':
      return 'Hackathon';
    case 'SYMPOSIUM':
      return 'Symposium';
    case 'CODING_COMPETITION':
      return 'Coding Competition';
    case 'WORKSHOP':
      return 'Workshop';
    case 'CERTIFICATION':
      return 'Certification';
    case 'PAPER_PRESENTATION':
      return 'Paper Presentation';
    case 'PROJECT_COMPETITION':
      return 'Project Competition';
    default:
      return 'Other';
  }
}

export function formatAchievementLevel(level: string): string {
  switch (level) {
    case 'PARTICIPATION':
      return 'Participation';
    case 'FINALIST':
      return 'Finalist';
    case 'WINNER':
      return 'Winner';
    case 'RUNNER_UP':
      return 'Runner-up';
    case 'HONORABLE_MENTION':
      return 'Honorable Mention';
    case 'CERTIFIED':
      return 'Certified';
    default:
      return 'Other';
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
