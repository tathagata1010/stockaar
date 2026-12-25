// The week's changes for the "what's new" post, from git history, with the latest
// section of docs/PROGRESS.md as a fallback. Pure parsing here; the script runs git.

const SKIP_TYPES = /^(chore|test|tests|docs|refactor|ci|build|style|revert|wip)(\(.+?\))?!?:/i;
const KEEP_TYPES = /^(feat|fix|perf)(\(.+?\))?!?:\s*/i;
/** Lines about the code itself, which no visitor would notice. */
const DEV_ONLY = /\b(test|tests|typecheck|lint|refactor|ci|cron secret|env|dependency|dependencies|bump|readme|\.tsx?\b|\.mts\b|lib\/|app\/|components\/|scripts\/|docs\/|redis|job|jobs)\b|co-authored-by/i;

/** Work on these posts themselves, on data suppliers and on what the site costs to run: not news to a visitor. */
const OURS = /\bmarketing\b|\bbuffer\b|\blaunch setup\b|\byahoo\b|\bshared (file|set|request)|\bcheap to serve\b/i;

const tidy = (s: string) => {
  const t = s.replace(KEEP_TYPES, "").replace(/\s+/g, " ").replace(/[.;\s]+$/, "").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
};

/** Parses `git log --format=%s%x1f%b%x1e` output into lines a visitor might care about. */
export function changesFromGitLog(log: string): string[] {
  const out: string[] = [];
  for (const record of log.split("\x1e")) {
    const [subject = "", body = ""] = record.split("\x1f").map((s) => s.trim());
    if (!subject || /^merge\b/i.test(subject) || SKIP_TYPES.test(subject) || /\bmarketing\b/i.test(subject)) continue;
    // Commit bodies wrap at about 72 characters, so a bullet can run over several lines.
    const bullets: string[] = [];
    let open = false;
    for (const line of body.split(/\r?\n/).map((l) => l.trim())) {
      if (/^[-*•]\s+/.test(line)) {
        bullets.push(line.replace(/^[-*•]\s+/, ""));
        open = true;
      } else if (open && line && !/^[\w-]+-by:/i.test(line)) bullets[bullets.length - 1] += ` ${line}`;
      else open = false;
    }
    const usable = bullets.filter((b) => !DEV_ONLY.test(b) && !OURS.test(b) && b.length > 8);
    if (usable.length) out.push(...usable.map(tidy));
    else if (!DEV_ONLY.test(subject)) out.push(tidy(subject));
  }
  return [...new Set(out.filter((l) => l.length > 8))].slice(0, 15);
}

/** The ticked items of the last section of docs/PROGRESS.md. */
export function changesFromProgress(md: string): string[] {
  const sections = md.split(/^## /m);
  const last = sections[sections.length - 1] ?? "";
  return last.split(/\r?\n/).map((l) => l.match(/^\s*-\s*\[x\]\s*(.+)$/i)?.[1]?.trim() ?? "").filter((l) => l && !DEV_ONLY.test(l)).map(tidy).slice(0, 15);
}
