// Every area's Spanish dictionary, merged in web/i18n/es.ts. One file per area keeps parallel work apart.
// Areas not translated yet fall back to English (app, chat, todos, onboarding, logins, messengers, pages,
// settings, undo, server): they are added in later pull requests.
import { ES_TOOLS } from './tools.ts';
import { ES_LOAD } from './load.ts';
import { ES_SLACK } from './slack.ts';
import { ES_VOICE } from './voice.ts';
import { ES_INBOXSPLIT } from './inboxsplit.ts';
import { ES_SNIPPETS } from './snippets.ts';
import { ES_SENDTIME } from './sendtime.ts';
import { ES_INBOXCAL } from './inboxcal.ts';
import { ES_PEOPLE } from './people.ts';
import { ES_SECRETS } from './secrets.ts';
import { ES_SERVERS } from './servers.ts';
import { ES_KEYBINDINGS } from './keybindings.ts';

export const PARTS: Record<string, Record<string, string>> = {
  tools: ES_TOOLS,
  load: ES_LOAD,
  slack: ES_SLACK,
  voice: ES_VOICE,
  inboxsplit: ES_INBOXSPLIT,
  snippets: ES_SNIPPETS,
  sendtime: ES_SENDTIME,
  inboxcal: ES_INBOXCAL,
  people: ES_PEOPLE,
  secrets: ES_SECRETS,
  servers: ES_SERVERS,
  keybindings: ES_KEYBINDINGS,
};
