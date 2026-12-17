// Every area's French dictionary, merged in web/i18n/fr.ts. One file per area keeps parallel work apart.
import { FR_APP } from './app.ts';
import { FR_CHAT } from './chat.ts';
import { FR_TOOLS } from './tools.ts';
import { FR_TODOS } from './todos.ts';
import { FR_ONBOARDING } from './onboarding.ts';
import { FR_LOGINS } from './logins.ts';
import { FR_MESSENGERS } from './messengers.ts';
import { FR_PAGES } from './pages.ts';
import { FR_SETTINGS } from './settings.ts';
import { FR_UNDO } from './undo.ts';
import { FR_SERVER } from './server.ts';
import { FR_LOAD } from './load.ts';
import { FR_SLACK } from './slack.ts';
import { FR_VOICE } from './voice.ts';
import { FR_INBOXSPLIT } from './inboxsplit.ts';
import { FR_SNIPPETS } from './snippets.ts';
import { FR_SENDTIME } from './sendtime.ts';
import { FR_INBOXCAL } from './inboxcal.ts';
import { FR_PEOPLE } from './people.ts';
import { FR_SECRETS } from './secrets.ts';
import { FR_SERVERS } from './servers.ts';
import { FR_KEYBINDINGS } from './keybindings.ts';
import { FR_SEARCH } from './search.ts';
import { FR_BOTS } from './bots.ts';

export const PARTS: Record<string, Record<string, string>> = {
  app: FR_APP,
  chat: FR_CHAT,
  tools: FR_TOOLS,
  todos: FR_TODOS,
  onboarding: FR_ONBOARDING,
  logins: FR_LOGINS,
  messengers: FR_MESSENGERS,
  pages: FR_PAGES,
  settings: FR_SETTINGS,
  undo: FR_UNDO,
  server: FR_SERVER,
  load: FR_LOAD,
  slack: FR_SLACK,
  voice: FR_VOICE,
  inboxsplit: FR_INBOXSPLIT,
  snippets: FR_SNIPPETS,
  sendtime: FR_SENDTIME,
  inboxcal: FR_INBOXCAL,
  people: FR_PEOPLE,
  secrets: FR_SECRETS,
  servers: FR_SERVERS,
  keybindings: FR_KEYBINDINGS,
  search: FR_SEARCH,
  bots: FR_BOTS,
};
