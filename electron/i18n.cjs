// The desktop app's own words (menus, dialogs, notifications, the start and setup pages) in the person's language.
// The page decides the language (web/i18n.ts: Settings › App › Language) and tells it through preload's setLanguage; main.cjs
// keeps it in prefs.json, so the start page shown before any server answers speaks it too. English source strings are
// the keys, as in web/i18n.ts; a key without German shows the English text. {name} marks are filled from `vars`.
// The German words follow the web's dictionary (web/i18n/de.ts): Chat, Braucht dich, Arbeitet, Archiviert, Später, …
// Pure apart from the current language; tested in i18n.test.cjs (placeholders, and every key the app uses has German).

const DE = {
  // Menus (main.cjs)
  File: 'Datei',
  Edit: 'Bearbeiten',
  Chat: 'Chat',
  Go: 'Gehe zu',
  View: 'Ansicht',
  Window: 'Fenster',
  Help: 'Hilfe',
  Dictation: 'Diktieren',
  'New Chat': 'Neuer Chat',
  'Command Palette…': 'Befehlspalette …',
  'Settings…': 'Einstellungen …',
  'AI Providers…': 'KI-Anbieter …',
  'Connectors…': 'Konnektoren …',
  'Your Computer…': 'Dein Computer …',
  "I'm Closing My Computer…": 'Ich klappe meinen Computer zu …',
  // File › Server (main.cjs serverMenu): the saved servers, add one, remove the current one.
  Server: 'Server',
  'Add Server…': 'Server hinzufügen …',
  '{n} need you': '{n} brauchen dich',
  // Notifications from the other saved servers (watch.cjs)
  'Has a question': 'Hat eine Frage',
  'Is done': 'Ist fertig',
  'Hit a usage limit': 'Hat ein Nutzungslimit erreicht',
  'Stopped with an error': 'Mit einem Fehler gestoppt',
  Stopped: 'Gestoppt',
  'Needs you': 'Braucht dich',
  '(+{n} more)': '(+{n} weitere)',
  'A chat': 'Ein Chat',
  Remove: 'Entfernen',
  'This computer': 'Dieser Computer',
  'Remove This Server…': 'Diesen Server entfernen …',
  'Remove {name} from this app?': '{name} aus dieser App entfernen?',
  'Taskdesk forgets this server and opens the next one. Nothing on the server is deleted; you can add it again with a new invite link or its address.':
    'Taskdesk vergisst diesen Server und öffnet den nächsten. Auf dem Server wird nichts gelöscht; du kannst ihn mit einem neuen Einladungslink oder seiner Adresse wieder hinzufügen.',
  'Taskdesk forgets this server. Nothing on the server is deleted; you can add it again with a new invite link or its address.':
    'Taskdesk vergisst diesen Server. Auf dem Server wird nichts gelöscht; du kannst ihn mit einem neuen Einladungslink oder seiner Adresse wieder hinzufügen.',
  'Set Up a New Server…': 'Neuen Server einrichten …',
  'Ask Again for Every Chat': 'Bei jedem Chat wieder fragen',
  'This computer: {state}': 'Dieser Computer: {state}',
  connected: 'verbunden',
  'waiting for your OK in Settings › Your computer': 'wartet auf dein OK unter Einstellungen › Dein Computer',
  'connecting…': 'verbindet …',
  offline: 'offline',
  Exit: 'Beenden',
  Quit: 'Beenden',
  'Update Now ({key})': 'Jetzt aktualisieren ({key})',
  'Restart to Update to {version} ({key})': 'Neu starten für {version} ({key})',
  'Restart to Update ({key})': 'Zum Aktualisieren neu starten ({key})',
  'Checking for Updates…': 'Suche nach Updates …',
  'Downloading {version}…': 'Lade {version} …',
  'Downloading…': 'Lädt …',
  'Download Taskdesk {version}… ({key})': 'Taskdesk {version} laden … ({key})',
  'Download Taskdesk… ({key})': 'Taskdesk laden … ({key})',
  'Keyboard Shortcuts': 'Tastenkürzel',
  'Write a Reply': 'Antwort schreiben',
  'Ask a Question': 'Frage stellen',
  'Remind Me…': 'Erinnern …',
  'Remove Reminder': 'Erinnerung entfernen',
  'Archive / Unarchive': 'Archivieren / Zurückholen',
  'Stop Agent': 'Agent stoppen',
  'End Schedule': 'Zeitplan beenden',
  'Rewind…': 'Zurückspulen …',
  'Model…': 'Modell …',
  'Run On…': 'Ausführen auf …',
  'Open a Link…': 'Link öffnen …',
  'Terminal in Chat Folder': 'Terminal im Ordner des Chats',
  'Rename…': 'Umbenennen …',
  'Needs You': 'Braucht dich',
  Working: 'Arbeitet',
  Archived: 'Archiviert',
  Later: 'Später',
  Scheduled: 'Geplant',
  'Next Chat': 'Nächster Chat',
  'Previous Chat': 'Vorheriger Chat',
  'Search Chats': 'Chats suchen',
  'To-dos': 'To-dos',
  'Details Panel': 'Detailbereich',
  'Local Browser': 'Lokaler Browser',
  'Report a Bug…': 'Fehler melden …',
  // Electron's own items, named only outside English (role() in main.cjs)
  'About Taskdesk': 'Über Taskdesk',
  'Hide Taskdesk': 'Taskdesk ausblenden',
  'Hide Others': 'Andere ausblenden',
  'Quit Taskdesk': 'Taskdesk beenden',
  Undo: 'Rückgängig',
  Redo: 'Wiederholen',
  Cut: 'Ausschneiden',
  Copy: 'Kopieren',
  Paste: 'Einfügen',
  'Paste and Match Style': 'Einfügen und Stil anpassen',
  Delete: 'Löschen',
  'Select All': 'Alles auswählen',
  Reload: 'Neu laden',
  'Toggle Developer Tools': 'Entwicklerwerkzeuge ein/aus',
  'Actual Size': 'Originalgröße',
  'Zoom In': 'Vergrößern',
  'Zoom Out': 'Verkleinern',
  Minimize: 'Minimieren',
  Zoom: 'Zoomen',
  'Bring All to Front': 'Alle nach vorne bringen',
  'Close Window': 'Fenster schließen',

  // View › Dictation (dictation.cjs)
  'Hold fn / 🌐 to Dictate': 'fn / 🌐 gedrückt halten zum Diktieren',
  'Extra Dictation Key': 'Zusätzliche Diktiertaste',
  None: 'Keine',
  'Right Option (⌥)': 'Rechte Wahltaste (⌥)',
  'Right Command (⌘)': 'Rechte Befehlstaste (⌘)',
  'Right Control (⌃)': 'Rechte Control-Taste (⌃)',
  'Dictation key 🎤 (Logitech)': 'Diktiertaste 🎤 (Logitech)',
  'Set Key… (press it)': 'Taste festlegen … (drück sie)',
  Microphone: 'Mikrofon',
  // The dictation bar when the microphone does not start (dictation.cjs micText; the same German as web/i18n/de/voice.ts)
  'No microphone found. Connect one and try again.': 'Kein Mikrofon gefunden. Schließ eines an und versuch es noch einmal.',
  'The microphone is in use or not working. Close other apps that use it and try again.': 'Das Mikrofon ist belegt oder funktioniert nicht. Schließ andere Apps, die es nutzen, und versuch es noch einmal.',
  'The microphone did not start. Check that it is connected and try again.': 'Das Mikrofon startet nicht. Prüf, ob es angeschlossen ist, und versuch es noch einmal.',
  'The microphone is blocked. Turn it on in Windows Settings › Privacy & security › Microphone.': 'Das Mikrofon ist blockiert. Schalte es in den Windows-Einstellungen › Datenschutz und Sicherheit › Mikrofon ein.',
  'The microphone is blocked. Allow Taskdesk in System Settings › Privacy & Security › Microphone.': 'Das Mikrofon ist blockiert. Erlaube Taskdesk in Systemeinstellungen › Datenschutz & Sicherheit › Mikrofon.',
  "The microphone is blocked. Check your system's privacy and sound settings.": 'Das Mikrofon ist blockiert. Prüf die Datenschutz- und Toneinstellungen deines Systems.',
  'Automatic (built-in, not AirPods)': 'Automatisch (eingebautes, nicht AirPods)',
  'System Default': 'Systemstandard',
  '(not connected)': '(nicht verbunden)',
  'Voice input is off (Settings › Voice)': 'Spracheingabe ist aus (Einstellungen › Spracheingabe)',
  'Hold fn to dictate: allow Input Monitoring…': 'fn halten zum Diktieren: Eingabeüberwachung erlauben …',
  'Start / Stop Dictation': 'Diktieren starten / stoppen',

  // Dialogs and notifications (main.cjs, computeragent.cjs, serverversion.cjs)
  OK: 'OK',
  Cancel: 'Abbrechen',
  'Not now': 'Nicht jetzt',
  'Chrome cannot open this approval page': 'Chrome kann diese Freigabeseite nicht öffnen',
  'Chrome’s Secure DNS uses a public resolver that does not know tailnet names. In Chrome › Settings › Privacy and security › Use secure DNS, pick “OS default”.':
    'Das sichere DNS von Chrome nutzt einen öffentlichen Resolver, der Tailnet-Namen nicht kennt. Wähle in Chrome › Einstellungen › Datenschutz und Sicherheit › Sicheres DNS verwenden „Betriebssystem-Standard“.',
  'This is not an invite link. It starts with taskdesk://join.': 'Das ist kein Einladungslink. Er beginnt mit taskdesk://join.',
  'Copy the command': 'Befehl kopieren',
  'The download stopped. It tries again by itself within 5 minutes.': 'Der Download wurde unterbrochen. Er versucht es innerhalb von 5 Minuten von selbst erneut.',
  'Could not reach GitHub. It checks again by itself within 5 minutes.': 'GitHub ist nicht erreichbar. Innerhalb von 5 Minuten wird von selbst erneut geprüft.',
  'Could not reach GitHub for the newest version.': 'GitHub ist für die neueste Version nicht erreichbar.',
  'Could not start the update.': 'Das Update konnte nicht starten.',
  'Taskdesk asks': 'Taskdesk fragt',
  'Run on this computer?': 'Auf diesem Computer ausführen?',
  // A server this app created (main.cjs: cloudItems, askCreated, createdNotice) and the setup watch's notification (onJoin)
  'Your Taskdesk server is ready': 'Dein Taskdesk-Server ist bereit',
  'Taskdesk asks once, then connects to it.': 'Taskdesk fragt einmal nach und verbindet sich dann mit ihm.',
  'Open Taskdesk to connect to it.': 'Öffne Taskdesk, um dich mit ihm zu verbinden.',
  'This setup link does not work': 'Dieser Einrichtungslink funktioniert nicht',
  'You created this server at {provider}, and it reported {reported}.': 'Du hast diesen Server bei {provider} erstellt, und er hat {reported} gemeldet.',
  'Your setup reported this server: {reported}.': 'Deine Einrichtung hat diesen Server gemeldet: {reported}.',
  'Server at {provider} Not Joined ({server})…': 'Server bei {provider} nicht verbunden ({server}) …',
  'Unfinished Server Creation at {provider}…': 'Unfertige Servererstellung bei {provider} …',
  'Delete This Server at {provider}…': 'Diesen Server bei {provider} löschen …',
  'Open {provider}': '{provider} öffnen',
  'Delete this server at {provider}?': 'Diesen Server bei {provider} löschen?',
  'Taskdesk does not delete it for you. This opens the server “{server}” in {provider}’s console, where you delete it. Everything on it (chats, files, sign-ins) goes with it, and {provider} stops billing it.':
    'Taskdesk löscht ihn nicht für dich. Das öffnet den Server „{server}“ in der Konsole von {provider}, wo du ihn löschst. Alles darauf (Chats, Dateien, Anmeldungen) geht mit, und {provider} berechnet ihn nicht mehr.',
  'I deleted it': 'Ich habe ihn gelöscht',
  'A server Taskdesk created at {provider} is not connected yet: {server}': 'Ein Server, den Taskdesk bei {provider} erstellt hat, ist noch nicht verbunden: {server}',
  'Created {time}, id {id}. {provider} bills it until you delete it. Connect to it from File › Set Up a New Server…, or delete it in {provider}’s console.':
    'Erstellt {time}, ID {id}. {provider} berechnet ihn, bis du ihn löschst. Verbinde dich mit ihm über Datei › Neuen Server einrichten … oder lösche ihn in der Konsole von {provider}.',
  'Its setup script “Taskdesk setup …” (it holds a setup token) may still be in your Hostinger account: delete it under VPS › Settings › Post-install scripts.':
    'Sein Einrichtungsskript „Taskdesk setup …“ (es enthält ein Einrichtungs-Token) ist vielleicht noch in deinem Hostinger-Konto: Lösche es unter VPS › Settings › Post-install scripts.',
  'Yes, it is deleted': 'Ja, er ist gelöscht',
  'Forget the server {server} at {provider}?': 'Den Server {server} bei {provider} vergessen?',
  'Only when you deleted it in the console: Taskdesk then stops reminding you of it.': 'Nur wenn du ihn in der Konsole gelöscht hast: Taskdesk erinnert dich dann nicht mehr daran.',
  'Open Create my server': 'Servererstellung öffnen',
  'A server creation at {provider} did not finish': 'Eine Servererstellung bei {provider} wurde nicht abgeschlossen',
  'It may have made a server that {provider} bills. Create my server checks for it first with a {provider} token and never makes a second one; or check {provider}’s console.':
    'Dabei ist vielleicht ein Server entstanden, den {provider} berechnet. Die Servererstellung sucht zuerst mit einem {provider}-Token danach und erstellt nie einen zweiten; oder sieh in der Konsole von {provider} nach.',
  // This computer's device key (devicekey.cjs): the same words as the Mac's Touch ID dialog (server/macprompt.ts).
  'Taskdesk: sign you in to {sites}?': 'Taskdesk: dich bei {sites} anmelden?',
  'Taskdesk: pay {amount} on {sites}?': 'Taskdesk: {amount} auf {sites} bezahlen?',
  'Taskdesk: pay on {sites}?': 'Taskdesk: auf {sites} bezahlen?',
  'One payment, the agent presses pay': 'Eine Zahlung, der Agent drückt auf Bezahlen',
  'One payment, Taskdesk presses pay': 'Eine Zahlung, Taskdesk drückt auf Bezahlen',
  '{n} h': '{n} Std.',
  '{n} min': '{n} Min.',
  'Taskdesk: let an agent use {sites}?': 'Taskdesk: einen Agenten {sites} nutzen lassen?',
  'Taskdesk: hand the {name} back to the server?': 'Taskdesk: {name} wieder dem Server geben?',
  'Every chat can then use it without asking.': 'Jeder Chat kann sie dann ohne Nachfrage nutzen.',
  'This computer refreshes the sign-in itself; the server gets only an access token that ends within an hour.': 'Dieser Computer erneuert die Anmeldung selbst; der Server bekommt nur einen Zugangs-Token, der nach höchstens einer Stunde endet.',
  Approve: 'Freigeben',
  Deny: 'Ablehnen',
  'This computer could not keep a key: {why}': 'Dieser Computer konnte keinen Schlüssel aufbewahren: {why}',
  'Taskdesk: link your phone?': 'Taskdesk: dein Handy verknüpfen?',
  'Your phone shows a code. Click Link only when it is exactly this one:': 'Dein Handy zeigt einen Code. Klick nur auf Verknüpfen, wenn es genau dieser ist:',
  'Then your phone and this computer share the vaults that ask you, and both approve.': 'Dann teilen dein Handy und dieser Computer die Tresore, die dich fragen, und beide geben frei.',
  Link: 'Verknüpfen',
  'Taskdesk: give your phone these vaults?': 'Taskdesk: deinem Handy diese Tresore geben?',
  'Your phone is linked with this computer. These vaults are only on this computer so far:': 'Dein Handy ist mit diesem Computer verknüpft. Diese Tresore sind bisher nur auf diesem Computer:',
  'Your phone then gets its own copy: it shows them, opens them and approves their logins too. Nothing is readable on the server.':
    'Dein Handy bekommt dann eine eigene Kopie: Es zeigt sie, öffnet sie und gibt ihre Logins auch frei. Auf dem Server ist nichts lesbar.',
  Give: 'Geben',
  'Allow for this chat': 'Für diesen Chat erlauben',
  'Don’t allow': 'Nicht erlauben',
  'A Taskdesk agent wants to start an agent chat on this computer.': 'Ein Taskdesk-Agent möchte auf diesem Computer einen Agent-Chat starten.',
  'A Taskdesk agent wants to use the apps on this computer in the background (Cua Driver) on this computer.':
    'Ein Taskdesk-Agent möchte die Apps auf diesem Computer im Hintergrund nutzen (Cua Driver).',
  'A Taskdesk agent wants to run a step on this computer.': 'Ein Taskdesk-Agent möchte auf diesem Computer einen Schritt ausführen.',
  'A Taskdesk agent wants to use a file on this computer.': 'Ein Taskdesk-Agent möchte auf diesem Computer eine Datei nutzen.',
  'A Taskdesk agent wants to run a command on this computer.': 'Ein Taskdesk-Agent möchte auf diesem Computer einen Befehl ausführen.',
  'Chat: {title}': 'Chat: {title}',
  unknown: 'unbekannt',
  'A yes counts for this chat for {hours} hours.': 'Ein Ja gilt für diesen Chat {hours} Stunden lang.',
  'You started this in Taskdesk.': 'Das hast du in Taskdesk gestartet.',
  '(1 more line)': '(1 weitere Zeile)',
  '({n} more lines)': '({n} weitere Zeilen)',
  'Show the command': 'Befehl zeigen',
  'The command': 'Der Befehl',
  Back: 'Zurück',
  'Taskdesk wants to see what is on this computer for “Import from your computer”: only names and counts, nothing is copied yet.':
    'Taskdesk möchte für „Von deinem Computer importieren“ nachsehen, was auf diesem Computer ist: nur Namen und Anzahlen, noch wird nichts kopiert.',
  'Taskdesk wants to copy what you ticked in “Import from your computer” to your server.':
    'Taskdesk möchte das, was du in „Von deinem Computer importieren“ angehakt hast, auf deinen Server kopieren.',
  'Taskdesk wants to make a key for your server with Claude Code here (claude setup-token). Your browser opens Claude’s page: click Authorize there. Claude Code stays signed in here.':
    'Taskdesk möchte mit Claude Code hier einen Schlüssel für deinen Server erstellen (claude setup-token). Dein Browser öffnet die Seite von Claude: Klicke dort auf „Autorisieren“. Claude Code bleibt hier angemeldet.',
  'Taskdesk wants to open ChatGPT’s sign-in page in your browser here, for your server. Enter the code your server shows. Nothing on this computer changes.':
    'Taskdesk möchte hier in deinem Browser die Anmeldeseite von ChatGPT für deinen Server öffnen. Gib dort den Code ein, den dein Server zeigt. Auf diesem Computer ändert sich nichts.',
  'Taskdesk wants to open Google’s sign-in page in your browser here, for your server. Nothing on this computer changes.':
    'Taskdesk möchte hier in deinem Browser die Anmeldeseite von Google für deinen Server öffnen. Auf diesem Computer ändert sich nichts.',
  'Taskdesk wants to open OpenRouter’s sign-in page in your browser here, for your server. Nothing on this computer changes.':
    'Taskdesk möchte hier in deinem Browser die Anmeldeseite von OpenRouter für deinen Server öffnen. Auf diesem Computer ändert sich nichts.',
  'Join your Taskdesk network?': 'Deinem Taskdesk-Netzwerk beitreten?',
  'Server: {host}': 'Server: {host}',
  'Join Taskdesk Network': 'Taskdesk-Netzwerk beitreten',
  'Connect to the Taskdesk server at {host}?': 'Mit dem Taskdesk-Server unter {host} verbinden?',
  "This computer connects to that server's Taskdesk network, and Taskdesk opens on it instead of {current}.":
    'Dieser Computer verbindet sich mit dem Taskdesk-Netzwerk dieses Servers, und Taskdesk öffnet sich dort statt auf {current}.',
  "This computer connects to that server's Taskdesk network, and Taskdesk opens on it.":
    'Dieser Computer verbindet sich mit dem Taskdesk-Netzwerk dieses Servers, und Taskdesk öffnet sich dort.',
  'Only connect to a server you set up yourself, with an invite link you made in Settings › Environments › Taskdesk network or a setup you started.':
    'Verbinde dich nur mit einem Server, den du selbst eingerichtet hast, mit einem Einladungslink aus Einstellungen › Umgebungen › Taskdesk-Netzwerk oder einer Einrichtung, die du gestartet hast.',
  'Connect to {host}': 'Mit {host} verbinden',
  'Paste the invite link of your Taskdesk server (taskdesk://join?…): the one its setup gave you, or a new one from Settings › Environments › Taskdesk network. Taskdesk starts again on it.':
    'Füge den Einladungslink deines Taskdesk-Servers ein (taskdesk://join?…): den aus seiner Einrichtung oder einen neuen aus Einstellungen › Umgebungen › Taskdesk-Netzwerk. Taskdesk startet dann neu darauf.',
  // Install Taskdesk (install.cjs)
  'Install Taskdesk': 'Taskdesk installieren',
  'Taskdesk goes into your Applications folder, starts at login and updates itself.':
    'Taskdesk kommt in deinen Programme-Ordner, startet bei der Anmeldung und aktualisiert sich selbst.',
  'Install and open': 'Installieren und öffnen',
  'Installing Taskdesk…': 'Taskdesk wird installiert …',
  'Taskdesk opens again from your Applications folder in a moment.': 'Taskdesk öffnet sich gleich wieder aus deinem Programme-Ordner.',
  'Taskdesk could not be installed': 'Taskdesk konnte nicht installiert werden',
  'macOS did not allow the move.': 'macOS hat das Verschieben nicht erlaubt.',
  'Drag Taskdesk into your Applications folder instead, then open it from there.':
    'Zieh Taskdesk stattdessen in deinen Programme-Ordner und öffne es dort.',
  'Try again': 'Nochmal versuchen',
  'Taskdesk is already open': 'Taskdesk ist schon offen',
  'Quit it and install the new one?': 'Beenden und das neue installieren?',
  'Quit and install': 'Beenden und installieren',
  'Your Mac may ask for your password.': 'Dein Mac fragt evtl. nach deinem Passwort.',
  'Moving to Applications…': 'Wird in „Programme“ verschoben …',
  'Open Taskdesk from here this time': 'Taskdesk diesmal von hier öffnen',
  'Taskdesk {version} is out': 'Taskdesk {version} ist da',
  "Your system's updates install it ({command}). Click for the release notes.":
    'Die Updates deines Systems installieren es ({command}). Klicke für die Versionshinweise.',
  'The Taskdesk service on this computer runs an older version than this app.': 'Der Taskdesk-Dienst auf diesem Computer läuft mit einer älteren Version als diese App.',
  'Its automatic update did not run. Taskdesk › Update Now (⇧U) fetches the newest version.':
    'Sein automatisches Update ist nicht gelaufen. Taskdesk › Jetzt aktualisieren (⇧U) holt die neueste Version.',
  'This server runs an older Taskdesk than this app.': 'Dieser Server läuft mit einem älteren Taskdesk als diese App.',
  'The app shows what the server runs, so new features and texts appear only after the server is updated. Admins: Settings › Maintenance › Server updates › Update now (⇧U). A server without that section updates once with this command as root (it also sets up automatic updates):':
    'Die App zeigt, was auf dem Server läuft, also erscheinen neue Funktionen und Texte erst nach dem Update des Servers. Admins: Einstellungen › Wartung › Server-Updates › Jetzt aktualisieren (⇧U). Ein Server ohne diesen Bereich aktualisiert sich einmal mit diesem Befehl als root (er richtet auch automatische Updates ein):',

  // The start page (connect.cjs)
  'Connecting to Taskdesk…': 'Verbinde mit Taskdesk …',
  'Starting Taskdesk…': 'Taskdesk startet …',
  'The Taskdesk service on this computer is not up yet. This is normal right after you log in or on the first start.':
    'Der Taskdesk-Dienst auf diesem Computer läuft noch nicht. Das ist direkt nach der Anmeldung oder beim ersten Start normal.',
  'Connect to your Taskdesk server': 'Mit deinem Taskdesk-Server verbinden',
  'Paste the invite link your server’s setup gave you (taskdesk://join?…). A new one: Settings › Environments › Taskdesk network on a device that is in already, or sudo taskdesk-join on the server. No server yet? Set one up below.':
    'Füge den Einladungslink aus der Einrichtung deines Servers ein (taskdesk://join?…). Einen neuen gibt es unter Einstellungen › Umgebungen › Taskdesk-Netzwerk auf einem Gerät, das schon drin ist, oder mit sudo taskdesk-join auf dem Server. Noch kein Server? Richte unten einen ein.',
  'Can’t reach the Taskdesk server': 'Taskdesk-Server nicht erreichbar',
  'Your network is on, but the server does not answer over the Taskdesk network. Your chats keep running on the server.':
    'Dein Netzwerk ist an, aber der Server antwortet nicht über das Taskdesk-Netzwerk. Deine Chats laufen auf dem Server weiter.',
  'Connecting to the Taskdesk network…': 'Verbinde mit dem Taskdesk-Netzwerk …',
  'This computer is connecting to your server’s network. This takes a few seconds.': 'Dieser Computer verbindet sich mit dem Netzwerk deines Servers. Das dauert ein paar Sekunden.',
  'You are offline': 'Du bist offline',
  'Taskdesk connects again by itself when your network is back. Your chats keep running on the server.':
    'Taskdesk verbindet sich von selbst wieder, sobald dein Netzwerk zurück ist. Deine Chats laufen auf dem Server weiter.',
  'Your network is on, but the server does not answer. Check that Tailscale (or your VPN) is connected. Your chats keep running on the server.':
    'Dein Netzwerk ist an, aber der Server antwortet nicht. Prüfe, ob Tailscale (oder dein VPN) verbunden ist. Deine Chats laufen auf dem Server weiter.',
  'The Taskdesk server has a problem': 'Der Taskdesk-Server hat ein Problem',
  'It answered with an error. It is probably restarting after an update.': 'Er hat mit einem Fehler geantwortet. Wahrscheinlich startet er nach einem Update neu.',
  'The Taskdesk service on this computer is starting. The first start can take up to a minute.': 'Der Taskdesk-Dienst auf diesem Computer startet. Der erste Start kann bis zu einer Minute dauern.',
  'Taskdesk connects again by itself. Your chats keep running on the server.': 'Taskdesk verbindet sich von selbst wieder. Deine Chats laufen auf dem Server weiter.',
  'Retry now': 'Jetzt erneut versuchen',
  'Invite link of your Taskdesk server': 'Einladungslink deines Taskdesk-Servers',
  'The invite link from your server’s setup.':
    'Der Einladungslink aus der Einrichtung deines Servers.',
  Connect: 'Verbinden',
  'No server yet? One with any cloud provider sets itself up, no SSH needed.': 'Noch kein Server? Einer bei einem beliebigen Cloud-Anbieter richtet sich selbst ein, ganz ohne SSH.',
  'Set up a new server': 'Neuen Server einrichten',
  // The start page's demo (connect.cjs; web/demo.html)
  'Just looking? Try Taskdesk with sample chats first, no server needed.': 'Erst mal schauen? Probier Taskdesk mit Beispiel-Chats aus, ganz ohne Server.',
  'Try Taskdesk with sample chats. Nothing leaves this computer (D)': 'Probier Taskdesk mit Beispiel-Chats aus. Nichts verlässt diesen Computer (D)',
  'Try the demo': 'Demo ausprobieren',
  'Back to your server setup': 'Zurück zur Einrichtung deines Servers',
  'Connect to another server with its invite link or address': 'Mit einem anderen Server verbinden, per Einladungslink oder Adresse',
  'Change server': 'Server wechseln',
  'Taskdesk runs on a server already? Connect to it with its address or an invite link.': 'Taskdesk läuft schon auf einem Server? Verbinde dich mit seiner Adresse oder einem Einladungslink.',
  'Connect to a server instead': 'Stattdessen mit einem Server verbinden',
  'Still stuck?': 'Hängt es immer noch?',
  'Restart the service in Terminal:': 'Starte den Dienst im Terminal neu:',
  works: 'geht',
  fails: 'geht nicht',
  'not checked': 'nicht geprüft',
  'Starting…': 'Startet …',
  'Connecting…': 'Verbinde …',
  'Trying again in {n} s': 'Neuer Versuch in {n} s',
  'attempt {n}': 'Versuch {n}',

  // The network check (netcheck.cjs)
  Network: 'Netzwerk',
  'Live connection lost': 'Live-Verbindung verloren',
  'No internet': 'Kein Internet',
  'DNS does not work': 'DNS funktioniert nicht',
  'This Wi-Fi wants you to sign in': 'Dieses WLAN möchte, dass du dich anmeldest',
  'The server answers; the live connection comes back by itself.': 'Der Server antwortet; die Live-Verbindung kommt von selbst zurück.',
  'No network is connected.': 'Kein Netzwerk verbunden.',
  'You are on a network, but it does not reach the internet.': 'Du bist in einem Netzwerk, aber es erreicht das Internet nicht.',
  'The internet answers, but names do not resolve. Try another network or DNS server.': 'Das Internet antwortet, aber Namen werden nicht aufgelöst. Versuch ein anderes Netzwerk oder einen anderen DNS-Server.',
  'Open a web page in your browser to sign in to this network.': 'Öffne eine Webseite in deinem Browser, um dich bei diesem Netzwerk anzumelden.',
  'Tailscale is off on this computer': 'Tailscale ist auf diesem Computer aus',
  'The server is on your tailnet. Turn Tailscale on and Taskdesk connects by itself.': 'Der Server ist in deinem Tailnet. Schalte Tailscale ein, dann verbindet sich Taskdesk von selbst.',
  'The server does not answer over the Taskdesk network': 'Der Server antwortet nicht über das Taskdesk-Netzwerk',
  'The app’s network helper runs, but finds no way to the server. This network may block it (a company firewall: turn on your VPN or try a hotspot), or the server is down.':
    'Der Netzwerk-Helfer der App läuft, findet aber keinen Weg zum Server. Dieses Netzwerk sperrt ihn vielleicht (eine Firmen-Firewall: schalte dein VPN ein oder nimm einen Hotspot), oder der Server ist aus.',
  'This network blocks the server': 'Dieses Netzwerk sperrt den Server',
  'A firewall on this network ({vendor}) stands between you and the server. The server itself is probably fine: turn on your VPN or use another network (a hotspot).':
    'Eine Firewall in diesem Netzwerk ({vendor}) steht zwischen dir und dem Server. Der Server selbst läuft wahrscheinlich: schalte dein VPN ein oder nimm ein anderes Netzwerk (einen Hotspot).',
  'The server’s name does not resolve': 'Der Name des Servers wird nicht aufgelöst',
  'Check the server address, or that Tailscale (or your VPN) is connected.': 'Prüfe die Server-Adresse oder ob Tailscale (oder dein VPN) verbunden ist.',
  'The server does not answer': 'Der Server antwortet nicht',
  'There is no route to it: this network may block it (a company firewall: turn on your VPN or try a hotspot), Tailscale or the VPN is not connected, or the server is down.':
    'Es gibt keinen Weg zu ihm: dieses Netzwerk sperrt ihn vielleicht (eine Firmen-Firewall: schalte dein VPN ein oder nimm einen Hotspot), Tailscale oder das VPN ist nicht verbunden, oder der Server ist aus.',
  'The server refuses the connection': 'Der Server lehnt die Verbindung ab',
  'The machine is up, but Taskdesk is not running on it.': 'Die Maschine läuft, aber Taskdesk läuft nicht darauf.',
  'Secure connection to the server failed': 'Sichere Verbindung zum Server fehlgeschlagen',
  'Its certificate is not valid for this address.': 'Sein Zertifikat gilt nicht für diese Adresse.',
  'The server has a problem': 'Der Server hat ein Problem',
  'It answered with an error; it is probably restarting after an update.': 'Er hat mit einem Fehler geantwortet; wahrscheinlich startet er nach einem Update neu.',
  'The Taskdesk network is not running': 'Das Taskdesk-Netzwerk läuft nicht',
  'The app’s network helper did not start. Quit and open Taskdesk again.': 'Der Netzwerk-Helfer der App ist nicht gestartet. Beende Taskdesk und öffne es erneut.',
  'Your internet works, but the server does not answer.': 'Dein Internet geht, aber der Server antwortet nicht.',

  // The tour's server setup (setupclaim.cjs createSteps and CREATE, through main.cjs tourSetupModel)
  'The page has Ubuntu 24.04 and {plan} picked already. Choose a region near you.': 'Auf der Seite sind Ubuntu 24.04 und {plan} schon ausgewählt. Wähl eine Region in deiner Nähe.',
  'Pick Ubuntu 24.04, {size}, and a region near you.': 'Wähl Ubuntu 24.04 und {size}, dazu eine Region in deiner Nähe.',
  '4 vCPU and 8 GB memory': '4 vCPU und 8 GB Arbeitsspeicher',
  'Create the server with a password, or your SSH key if you have one.': 'Erstell den Server mit einem Passwort oder deinem SSH-Schlüssel, falls du einen hast.',
  'Once it runs, open the server’s browser terminal (console) and paste the one line there (it is on your clipboard).': 'Sobald er läuft, öffne das Browser-Terminal des Servers (Konsole) und füge dort die eine Zeile ein (sie ist in deiner Zwischenablage).',
  'Paste the user data into its “user data”, “cloud-init” or “startup script” field (it is on your clipboard).': 'Füge die User Data in sein Feld „user data“, „cloud-init“ oder „startup script“ ein (sie sind in deiner Zwischenablage).',
  '{field}: paste the script (it is on your clipboard).': '{field}: Füge das Skript ein (es ist in deiner Zwischenablage).',
  '{field}: paste the user data (it is on your clipboard).': '{field}: Füge die User Data ein (sie sind in deiner Zwischenablage).',
  'Pick a password, or your SSH key if you have one, then create the server. You never need to sign in to it.': 'Wähl ein Passwort oder deinen SSH-Schlüssel, falls du einen hast, und erstell dann den Server. Anmelden musst du dich dort nie.',
  'Its firewall must let in {ports}: {name}’s fix shows here if the check finds them closed.': 'Seine Firewall muss {ports} durchlassen. Findet die Prüfung sie zu, zeigt sich hier der Fix für {name}.',
  'A firewall in front of it must let in {ports} from anywhere.': 'Eine Firewall davor muss {ports} von überall durchlassen.',
  '443/tcp, 8444/tcp, 3478/udp and 41642/udp': '443/tcp, 8444/tcp, 3478/udp und 41642/udp',
  'Other provider': 'Anderer Anbieter',
  'North America, Europe, Asia and Australia': 'Nordamerika, Europa, Asien und Australien',
  'Data centers worldwide': 'Rechenzentren weltweit',
  'AWS regions worldwide': 'AWS-Regionen weltweit',
  'Google Cloud regions worldwide': 'Google-Cloud-Regionen weltweit',
  'US, Europe and Singapore': 'USA, Europa und Singapur',
  'Paris, Amsterdam and Warsaw': 'Paris, Amsterdam und Warschau',
  'North America, Europe and Asia-Pacific': 'Nordamerika, Europa und Asien-Pazifik',
  'US and Europe': 'USA und Europa',
  'US, Europe, Asia and Australia': 'USA, Europa, Asien und Australien',
  'US, Europe, Asia and South America': 'USA, Europa, Asien und Südamerika',
  'Any Ubuntu 24.04 machine': 'Jeder Rechner mit Ubuntu 24.04',
  // Taskdesk Cloud, the hosted version (cloudpage.cjs, cloudsignin.cjs, the start page and File menu in main.cjs)
  'Taskdesk Cloud': 'Taskdesk Cloud',
  'Taskdesk Cloud (hosted)': 'Taskdesk Cloud (gehostet)',
  'Taskdesk Cloud (Hosted)…': 'Taskdesk Cloud (gehostet) …',
  'Sign Out of Taskdesk Cloud': 'Von Taskdesk Cloud abmelden',
  'Or let Taskdesk run the server for you, with a Taskdesk Cloud plan.': 'Oder lass Taskdesk den Server für dich betreiben, mit einem Taskdesk-Cloud-Tarif.',
  'Sign in to Taskdesk Cloud, the hosted version, and connect to the server it runs for you (C)': 'Bei Taskdesk Cloud, der gehosteten Version, anmelden und mit dem Server verbinden, den sie für dich betreibt (C)',
  'Back to where you were (Esc)': 'Zurück dahin, wo du warst (Esc)',
  'Open my account': 'Mein Konto öffnen',
  'Opens your Taskdesk Cloud account in your browser (A)': 'Öffnet dein Taskdesk-Cloud-Konto im Browser (A)',
  'Check again': 'Erneut prüfen',
  'Ask Taskdesk Cloud again now (R)': 'Taskdesk Cloud jetzt erneut fragen (R)',
  'Finish the sign-in in your browser': 'Schließe die Anmeldung im Browser ab',
  'Sign in, confirm your second factor, then click “Connect the app”. Your browser hands you back to Taskdesk.': 'Melde dich an, bestätige deinen zweiten Faktor und klicke dann auf „Connect the app“. Dein Browser gibt dich an Taskdesk zurück.',
  'Open the browser again': 'Browser erneut öffnen',
  'Opens the sign-in page again (O)': 'Öffnet die Anmeldeseite erneut (O)',
  'Signing in…': 'Anmelden …',
  'Preparing your server…': 'Dein Server wird vorbereitet …',
  'A new server is being ordered for you. This takes 25 minutes to 3 hours. Taskdesk connects by itself once it is ready.': 'Für dich wird ein neuer Server bestellt. Das dauert 25 Minuten bis 3 Stunden. Taskdesk verbindet sich von selbst, sobald er bereit ist.',
  'Taskdesk Cloud is getting your server ready. This takes a few minutes. Taskdesk connects by itself once it is ready.': 'Taskdesk Cloud macht deinen Server bereit. Das dauert ein paar Minuten. Taskdesk verbindet sich von selbst, sobald er bereit ist.',
  'Installing Taskdesk on your server…': 'Taskdesk wird auf deinem Server installiert …',
  'This takes a few minutes. Taskdesk connects by itself once it is ready.': 'Das dauert ein paar Minuten. Taskdesk verbindet sich von selbst, sobald er bereit ist.',
  'Your server is almost ready…': 'Dein Server ist fast bereit …',
  'Taskdesk connects by itself once it is ready.': 'Taskdesk verbindet sich von selbst, sobald er bereit ist.',
  'You have no Taskdesk Cloud plan yet': 'Du hast noch keinen Taskdesk-Cloud-Tarif',
  'Pick a plan on your account page in your browser. Taskdesk goes on here by itself once your server is ordered.': 'Wähle auf deiner Kontoseite im Browser einen Tarif. Taskdesk macht hier von selbst weiter, sobald dein Server bestellt ist.',
  'Your server has a problem': 'Dein Server hat ein Problem',
  'Taskdesk Cloud could not set it up. Your account page says more, and support can help.': 'Taskdesk Cloud konnte ihn nicht einrichten. Deine Kontoseite sagt mehr, und der Support kann helfen.',
  'Your server is connected already': 'Dein Server ist schon verbunden',
  'Another device joined it first. On that device, make an invite link in Settings › Environments › Taskdesk network and open it here.': 'Ein anderes Gerät ist zuerst beigetreten. Erstelle auf diesem Gerät unter Einstellungen › Umgebungen › Taskdesk-Netzwerk einen Einladungslink und öffne ihn hier.',
  'Connecting to your server…': 'Verbinde mit deinem Server …',
  'Your server is ready': 'Dein Server ist bereit',
  'Connect this computer to it to start.': 'Verbinde diesen Computer damit, um loszulegen.',
  'Connect to my server': 'Mit meinem Server verbinden',
  'Connect this computer to your server (↵)': 'Diesen Computer mit deinem Server verbinden (↵)',
  'Sign in to Taskdesk': 'Bei Taskdesk anmelden',
  'Taskdesk Cloud runs your server for you. Sign in with your Taskdesk account in your browser, and this computer connects to your server.': 'Taskdesk Cloud betreibt deinen Server für dich. Melde dich im Browser mit deinem Taskdesk-Konto an, und dieser Computer verbindet sich mit deinem Server.',
  'Opens the sign-in in your browser (↵)': 'Öffnet die Anmeldung im Browser (↵)',
  'Signed in to Taskdesk Cloud': 'Bei Taskdesk Cloud angemeldet',
  'Sign out': 'Abmelden',
  'Signs this computer out of Taskdesk Cloud (X)': 'Meldet diesen Computer von Taskdesk Cloud ab (X)',
  'This is not a Taskdesk sign-in link.': 'Das ist kein Taskdesk-Anmeldelink.',
  'No sign-in is waiting in this app. Start “Sign in to Taskdesk” here again.': 'In dieser App wartet keine Anmeldung. Starte „Bei Taskdesk anmelden“ hier erneut.',
  'The sign-in took too long. Sign in again.': 'Die Anmeldung hat zu lange gedauert. Melde dich erneut an.',
  'This sign-in link is broken. Sign in again.': 'Dieser Anmeldelink ist kaputt. Melde dich erneut an.',
  'This sign-in link is not from the sign-in this app started. Sign in again.': 'Dieser Anmeldelink stammt nicht von der Anmeldung, die diese App gestartet hat. Melde dich erneut an.',
  'This sign-in link has no code. Sign in again.': 'Dieser Anmeldelink hat keinen Code. Melde dich erneut an.',
  'Taskdesk Cloud does not answer. Check your internet connection.': 'Taskdesk Cloud antwortet nicht. Prüfe deine Internetverbindung.',
  'Taskdesk Cloud has a problem right now. Try again in a minute.': 'Taskdesk Cloud hat gerade ein Problem. Versuch es in einer Minute erneut.',
  'The sign-in did not work (the code ran out or was used). Sign in again.': 'Die Anmeldung hat nicht geklappt (der Code ist abgelaufen oder wurde schon benutzt). Melde dich erneut an.',
  'Taskdesk Cloud answered with something this app does not know. Update the app.': 'Taskdesk Cloud hat etwas geantwortet, das diese App nicht kennt. Aktualisiere die App.',
  'You were signed out of Taskdesk Cloud. Sign in again.': 'Du wurdest von Taskdesk Cloud abgemeldet. Melde dich erneut an.',
  'Taskdesk Cloud has a problem right now. Taskdesk tries again by itself.': 'Taskdesk Cloud hat gerade ein Problem. Taskdesk versucht es von selbst erneut.',
};

// French menus and dialogs follow in their own change; until then a French app shows them in English.
const DICTS = { en: {}, de: DE, fr: {} };

/** The language codes the app knows; anything else is English. */
const langOf = (v) => (v === 'de' || v === 'fr' ? v : 'en');

/** The text of `key` in `lang` with its {marks} filled from `vars` (a missing mark stays as it is). Pure. */
function tr(lang, key, vars) {
  const raw = (lang !== 'en' && DICTS[langOf(lang)][key]) || key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

let current = 'en';
/** Sets the app's language; true when it changed (main.cjs then builds the menu again). */
function setLang(lang) {
  const next = langOf(lang);
  if (next === current) return false;
  current = next;
  return true;
}
const getLang = () => current;
/** The text in the app's current language. */
const t = (key, vars) => tr(current, key, vars);

/** Text for the start and setup pages' HTML. */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

module.exports = { DE, DICTS, langOf, tr, t, setLang, getLang, esc };
