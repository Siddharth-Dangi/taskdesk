// The text of the computer's Touch ID sheet for a website login, a card, a key or a 1Password change (loginsmac.ts,
// macitemlogins.ts). macOS draws the sheet itself: "“Taskdesk Logins” wants to <reason>." in the computer's own
// language, every line bold. So the first line finishes macOS's sentence in that language, and the rest is one short
// line: who asks, how long, from which vault. The site comes first, since that is what the person checks; the
// agent's reason stays on the phone's popup.
import { execFileSync } from 'node:child_process';

export type Lang = 'de' | 'fr' | 'en';

let lang: Lang | null = null;
/** The computer's language (macOS: the first of AppleLanguages), German, French or English; read once. */
export function macLang(): Lang {
  if (lang) return lang;
  let first = '';
  try {
    // Prints a plist array: ( "de-DE", "en-DE" ).
    first = execFileSync('defaults', ['read', '-g', 'AppleLanguages'], { encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] }).match(/[a-zA-Z]{2,3}(?:[-_][A-Za-z0-9]+)*/)?.[0] ?? '';
  } catch {
    first = process.env.LANG ?? '';
  }
  lang = /^de(?:[-_.]|$)/i.test(first) ? 'de' : /^fr(?:[-_.]|$)/i.test(first) ? 'fr' : 'en';
  return lang;
}
export const _setLang = (l: Lang | null) => void (lang = l);

const MANAGERS: Record<string, string> = { onepassword: '1Password', bitwarden: 'Bitwarden', keepassxc: 'KeePassXC', taskdesk: 'Taskdesk' };

/** "Work · 1Password": each vault once, with its password manager when known. */
export function sourceOf(vaults: { name: string; manager?: string }[]): string {
  return [...new Set(vaults.map((v) => [v.name, v.manager ? MANAGERS[v.manager] : undefined].filter(Boolean).join(' · ')))].join(', ');
}

/** Does a login's title only repeat its site ("Salesforce" for salesforce.com)? Then the sheet leaves it out (the
 *  phones' ApprovalFace.repeatsSite, same rule). */
export function repeatsSite(title: string, hosts: string[]): boolean {
  const t = title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (!t) return true;
  return hosts.some((h) => {
    const host = h.toLowerCase().replace(/^www\./, '');
    const parts = host.split('.');
    const name = (parts.length > 1 ? parts[parts.length - 2] : host).replace(/[^\p{L}\p{N}]/gu, '');
    return t === host.replace(/[^\p{L}\p{N}]/gu, '') || t === name;
  });
}

export function duration(minutes: number): string {
  return minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`;
}

type Line = { title: string; info: string };
const join = (parts: (string | undefined | false)[]) => parts.filter((p): p is string => !!p && !!p.trim()).join(' · ');

/** A login: "sign you in to salesforce.com" + "Inbound Manager · 2 h · Work · 1Password". */
export function loginLine(o: { sites: string[]; items: { title: string; host: string }[]; taskTitle: string; minutes: number; source: string }, l: Lang = macLang()): Line {
  const sites = o.sites.join(', ');
  const extra = o.items.filter((i) => !repeatsSite(i.title, [...o.sites, i.host])).map((i) => i.title);
  const title =
    l === 'de' ? `Taskdesk: dich bei ${sites} anmelden?`
    : l === 'fr' ? `Taskdesk\u00a0: vous connecter à ${sites}\u202f?`
    : `Taskdesk: sign you in to ${sites}?`;
  return {
    title,
    info: [extra.join(', '), join([o.taskTitle, duration(o.minutes), o.source])].filter(Boolean).join('\n'),
  };
}

/** A card: "pay €89.90 on bahn.de" + "Visa •••• 4242 · Book the train · One payment". */
export function cardLine(o: { sites: string[]; amount?: string; card: string; taskTitle: string; submit?: boolean; source: string }, l: Lang = macLang()): Line {
  const sites = o.sites.join(', ');
  const once =
    l === 'de' ? (o.submit ? 'Eine Zahlung, Taskdesk drückt auf Bezahlen' : 'Eine Zahlung, der Agent drückt auf Bezahlen')
    : l === 'fr' ? (o.submit ? 'Un paiement, Taskdesk clique sur Payer' : 'Un paiement, l’agent clique sur Payer')
    : o.submit ? 'One payment, Taskdesk presses pay' : 'One payment, the agent presses pay';
  const title =
    l === 'de' ? `Taskdesk: ${o.amount ? `${o.amount} ` : ''}auf ${sites} bezahlen?`
    : l === 'fr' ? `Taskdesk\u00a0: payer ${o.amount ? `${o.amount} ` : ''}sur ${sites}\u202f?`
    : `Taskdesk: pay ${o.amount ? `${o.amount} ` : ''}on ${sites}?`;
  return {
    title,
    info: once + '\n' + join([o.card, o.taskTitle, o.source]),
  };
}

/** A connector's key: "let an agent use google-work" + "Find the booking · 30 min · Private". */
export function secretLine(o: { sites: string[]; taskTitle: string; minutes: number; source: string }, l: Lang = macLang()): Line {
  const sites = o.sites.join(', ');
  const title =
    l === 'de' ? `Taskdesk: einen Agenten ${sites} nutzen lassen?`
    : l === 'fr' ? `Taskdesk\u00a0: autoriser un agent à utiliser ${sites}\u202f?`
    : `Taskdesk: let an agent use ${sites}?`;
  return { title, info: join([o.taskTitle, duration(o.minutes), o.source]) };
}

/** A 1Password change: its lines are what is approved, so they all stay. */
export function changeLine(o: { lines: string[]; taskTitle: string }, l: Lang = macLang()): Line {
  const title =
    l === 'de' ? 'Taskdesk: dein 1Password ändern?'
    : l === 'fr' ? 'Taskdesk\u00a0: modifier votre 1Password\u202f?'
    : 'Taskdesk: change your 1Password?';
  return { title, info: [o.lines.join('\n'), o.taskTitle].filter(Boolean).join('\n') };
}
