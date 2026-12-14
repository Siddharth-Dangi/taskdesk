# The Android app

Fully supported: every feature of the iPhone app. Google Play (`dev.taskdesk.mobile`) is coming soon; until then testers get it through our internal test on Google Play (ask us in an [issue](https://github.com/taskdeskdev/taskdesk/issues)), or build it yourself (below). Install and pair: SETUP.md,
"6b1. Android app". This page is for people who build, pair or host it.

Maintainers: the plan it was built by, the decisions, the security review and how it is released (signing, Google Play)
are in [maintainers/android.md](maintainers/android.md).

A native Android app (Kotlin + Jetpack Compose) with the features and design of the iPhone app (`ios/`). It talks to
the same phone listener of a Taskdesk server (`server/mobile.ts`: 127.0.0.1 behind the server's Taskdesk network node, bearer token, the same allowlist) and gets push through
Firebase Cloud Messaging (FCM) next to APNs in `server/push.ts`. Nothing new on the server's API: whatever the iPhone
may call, Android may call, and nothing more.

The app lives in `android/` (Gradle, its own build; no Node in it). Shared rules stay where they are and are tested on
every platform: `web/view.cases.json` (which list a chat is in) runs in `android/app/src/test` too, like
`ios/TaskdeskTests/ViewTests.swift`.

## Server: FCM next to APNs

- `Device` gets `platform: 'apns' | 'fcm'` (old entries: `apns`). `POST /api/push` takes `platform: 'fcm'` with the FCM
  registration token (its own format check; APNs tokens stay hex).
- FCM HTTP v1: a Google service account (JSON) signs a JWT, which is swapped for an access token (one hour, cached);
  `POST https://fcm.googleapis.com/v1/projects/<id>/messages:send`. The key comes from the environment like the APNs
  key: `TASKDESK_SECRET_FCM_KEY` (the JSON, base64 in one line) or `TASKDESK_FCM_KEY_FILE`.
- Every APNs send (`notifyTask`, `retractTask`, `notifyPerson`, `notifyVault`, `notifyTodo`, `notifyTest`) goes to FCM
  devices as a high-priority data message with the same fields (`taskId`, `askId`, `answer`, `category`, `open`,
  `clear`, `badge`, `kind`). `UNREGISTERED` / `INVALID_ARGUMENT` for the token forgets the device, like a 410 from Apple.
- `pushConfigured()` is true with either key; the setup item is "Phone app" for both phones.

## Build and try it

```bash
./scripts/mesh-android.sh                      # the Taskdesk network's .aar (Go of mesh/go.mod; installs the pinned NDK)
cd android
./gradlew assembleDebug testDebugUnitTest      # needs JDK 17 and the Android SDK (ANDROID_HOME or local.properties)
adb install app/build/outputs/apk/debug/app-debug.apk
```

Or take the `taskdesk-android-debug` artifact of the "Android" workflow run of a pull request. Press
⇧I in your server's Taskdesk and scan the phone code on the app's pairing screen (below; the phone app needs a server). With
push: set the four `taskdesk.fcm.*` values (android/gradle.properties says where) and the server's
`TASKDESK_SECRET_FCM_KEY`.

## The Taskdesk network

The server's own network (docs/mesh.md) is the phone's only way in: it pairs the phone with the code of Settings › Environments › Taskdesk network › Add a
phone: `taskdesk://join?control=…&target=<name>:5272&key=…&token=…`, scanned or pasted on the pairing screen (or opened
as a link). The app needs no other app and no VPN. When the camera cannot scan, "Type the code
instead" takes the server's address and the short code shown under the QR code (docs/phone-setup.md, "Type the code").

- The node is the Go package `mesh/mobile`, built by `scripts/mesh-android.sh` with gomobile (pinned in
  `mesh/go.mod` as a `tool`) and the pinned NDK into `android/app/build/mesh/taskdesk-net.aar` (not in git; the
  Android workflows build it before Gradle; arm64, arm and x86_64). Userspace: no `VpnService`, it carries only the
  app's own requests. Two Android specifics in `mesh/mobile`: `tailscale.com/feature/androidbin` (Android denies apps
  the netlink socket Go's `net.Interfaces` needs; without it `tsnet.Up` fails with "netlinkrib: permission denied"),
  and the build tag `ts_omit_logtail` (tsnet's log uploader wants a log folder Android does not have and panics;
  `meshclient` switches uploads to Tailscale's log service off on every platform anyway).
- `Pairing.parseJoin` takes the code (https control URL only, a plain host name and port as the target, the token
  kept as before). An old Tailscale link `taskdesk://pair?…` no longer pairs and shows `Pairing.OLD_CODE`. The control URL
  and target go into the preferences, the token into the Keystore file as before; the join key is used for the first start only and never stored. Pairing counts only once the node is up
  and `/api/me` answers; a code that failed is not tried again by the scanner (codes work once, for 30 minutes).
- `MeshNode.kt`: one state folder per server (hash of the control URL) in the no-backup files; the node starts when
  the app comes to the front and stops in the background (`ProcessLifecycleOwner` in `TaskdeskApp`), once the requests
  on their way are done (`began`/`ended`). Every request that waits for it waits for one shared start (`ensure`). A
  call from the background (a notification's action, the push token) starts it and it stops again after 30 s without
  a call. Requests wait, go out again and carry an Idempotency-Key by the rule of docs/mesh.md "Requests and the
  connection" (`api/ConnectionRules.kt`, `SendKeys`, `Api.sendRaw`).
  Disconnect (or connecting to another server) stops it and deletes its keys; the device stays listed under Settings ›
  Places › Taskdesk network until the person removes it there (on the web or in the phone apps).
- `Api` sends every call, `/media` and the live view's WebSocket to the node's proxy `http://127.0.0.1:<port>` with
  `X-Taskdesk-Net: <secret>` next to the bearer token (`base()`, `authorized()`); the proxy forwards to the phone
  listener on the server, which checks the token as always. The network security config allows plain http only
  to 127.0.0.1, the node's proxy.
- Tests: `PairingTest` (invite links), `MeshNodeTest` (a fake node: start once, no key on later starts, another server,
  forget, only a loopback answer, host names, one shared start, a bounded wait, the background stop after a send),
  `ConnectionRulesTest` (every case of `web/connection.cases.json`, the send keys).

## Connectors that ask you

Settings › Connectors › Connectors that ask you lists the person's connectors at the level "Asks you" and approves their
requests with the fingerprint or face. Nothing is added there: every connector, Google and Microsoft too, is added in
Taskdesk › Connectors, and its sign-in stays on the server. A Google or Microsoft account added on the phone earlier
(its refresh token in the Android Keystore) keeps working until 2027-06-30 (`PHONE_ACCOUNTS_UNTIL`, server/vault.ts):
each approval still mints one access token for that mode (`vault/OAuth.kt` `token`, `GET /api/vault?platform=android`
gives the app its client). Its row says "sign in again on the server: Taskdesk › Connectors"; there "Sign in again on
the server" moves it to the server under the same name, at "Asks you".

## The demo, push and privacy

- The demo: "Try the demo" on the pairing screen (`Demo.kt`, tested in `DemoTest`): sample chats answered inside the
  app (`Api` hands every call of the demo pairing to `Demo.handle`; nothing leaves the phone), so people without a
  Taskdesk and the Play review can use every screen. A reply or a picked step sets the chat to work and it comes back
  with a done card after a few seconds. Settings › Leave the demo goes back to pairing. It shows the same sample
  chats and to-dos as the other apps: `web/demo.json`, which the build copies alone into the app's assets
  (`demoAssets` in `app/build.gradle.kts`); Android's own samples (the server browser's cards, a chat waiting for room,
  the Bots) come on top in `Demo.kt`.
- Push without the project's key on the server: a self-hosted server has no service account of the Play app's Firebase project,
  so the Play build's notifications go through the push relay (`push-relay/README.md`), like the App Store app's. The
  app sends its Firebase project (`project`, from `FCM_PROJECT_ID`) and a random AES-256 key of its own (`key`,
  `push/PushSeal.kt`, kept like the pairing token) with its token; the server seals the FCM data map with it and the
  relay sends a data message with only `e`. Google sees no text. A fork with its own Firebase project and key never
  uses the relay.
- The app links the privacy policy (pairing screen and the list's ⋮ menu, `ui/Privacy.kt`), as Play requires.
