export function resolveAppVersion(
  env: Record<string, string | undefined>,
  readTags: () => string | null,
  warn?: (msg: string) => void,
): string;
export function pickNearestRelease(raw: string): string | null;
export function listTags(cwd: string): string | null;
