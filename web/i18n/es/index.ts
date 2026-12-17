// Every area's Spanish dictionary, merged in web/i18n/es.ts. One file per area keeps parallel work apart.
import { ES_APP } from './app.ts';
import { ES_CHAT } from './chat.ts';
import { ES_TOOLS } from './tools.ts';
import { ES_TODOS } from './todos.ts';
import { ES_ONBOARDING } from './onboarding.ts';
import { ES_LOGINS } from './logins.ts';
import { ES_MESSENGERS } from './messengers.ts';
import { ES_PAGES } from './pages.ts';
import { ES_SETTINGS } from './settings.ts';
import { ES_UNDO } from './undo.ts';
import { ES_SERVER } from './server.ts';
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
import { ES_SEARCH } from './search.ts';
import { ES_BOTS } from './bots.ts';

export const PARTS: Record<string, Record<string, string>> = {
  app: ES_APP,
  chat: ES_CHAT,
  tools: ES_TOOLS,
  todos: ES_TODOS,
  onboarding: ES_ONBOARDING,
  logins: ES_LOGINS,
  messengers: ES_MESSENGERS,
  pages: ES_PAGES,
  settings: ES_SETTINGS,
  undo: ES_UNDO,
  server: ES_SERVER,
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
  search: ES_SEARCH,
  bots: ES_BOTS,
};
