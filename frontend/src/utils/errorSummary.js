const RAW_DUMP_MARKERS = [
  'Traceback (most recent call last)',
  '/opt/deps/venv/lib/',
  'site-packages/',
  'node_modules/',
  '==== FAILURES ====',
  'short test summary info',
  '^^^^',
  'Earlier test failure:',
];

const NOISE_LINE_PATTERNS = [
  /^=+\s*.*\s*=+$/,
  /^_+\s*.*\s*_+$/,
  /^-+\s*.*\s*-+$/,
  /^!+.*!+$/,
  /^[\s^~]+$/,
  /^File\s+"[^"]+",\s+line\s+\d+/,
  /^For further information visit/i,
  /^See the documentation at/i,
  /^--\s*Docs:/i,
  /\/opt\/deps\/venv\/lib\//,
  /site-packages[/\\]/,
  /node_modules[/\\]/,
  /^def\s+test_/,
  /^class\s+/,
  /^>\s+/,
];

function isRawCodeDump(text) {
  return RAW_DUMP_MARKERS.some((marker) => text.includes(marker));
}

function isNoiseLine(trimmed) {
  if (!trimmed) return true;
  if (/^\d+:\s/.test(trimmed)) return true;
  return NOISE_LINE_PATTERNS.some((re) => re.test(trimmed));
}

export function formatCleanFailureMessage(rawText, maxLines = 5) {
  const text = (rawText || '').trim();
  if (!text) return '';
  if (!isRawCodeDump(text)) return text;

  const [primaryRaw, earlierRaw] = text.split('\n\nEarlier test failure:\n');
  const lines = (primaryRaw || '').split('\n');
  const headline = (lines[0] || '').trim();
  const highlights = [];

  for (const rawLine of lines.slice(1)) {
    const trimmed = rawLine.trim();
    if (isNoiseLine(trimmed)) continue;

    if (
      /^(FAILED|ERROR)\b[:\s]/.test(trimmed) ||
      /^E\s+/.test(trimmed) ||
      /^(?:[A-Za-z_][A-Za-z0-9_.]*(?:Error|Exception)(?:\s*\[[A-Za-z0-9_]+\])?|Failed):\s/.test(trimmed) ||
      /^\d+\s+(?:failed|errors?|passed)\b/.test(trimmed)
    ) {
      const normalized = trimmed.replace(/^E\s+/, '');
      if (!highlights.includes(normalized)) {
        highlights.push(normalized);
      }
    }
  }

  const output = [];
  if (headline && !isNoiseLine(headline)) {
    output.push(headline);
  }
  for (const item of highlights.slice(0, maxLines)) {
    const clean = item.length > 180 ? `${item.slice(0, 177)}...` : item;
    if (!output.includes(clean)) {
      output.push(`• ${clean}`);
    }
  }

  if (earlierRaw && output.length < maxLines) {
    const earlierSummary = earlierRaw
      .split('\n')
      .map((l) => l.trim())
      .find((l) => /^(FAILED|ERROR|E\s+|\d+\s+failed)/.test(l));
    if (earlierSummary) {
      const cleanEarlier = earlierSummary.replace(/^E\s+/, '').slice(0, 160);
      output.push(`• Earlier test issue: ${cleanEarlier}`);
    }
  }

  return output.length > 0 ? output.join('\n') : text.slice(0, 300);
}
