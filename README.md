# Quick session

[![npm version](https://img.shields.io/npm/v/pi-roam-quick-session)](https://www.npmjs.com/package/pi-roam-quick-session)

Start a session in any Pi Roam project without opening its **...** menu. Hover over the
project in the Coding sidebar or focus it with the keyboard, then choose **+**.
On phones the button stays visible.

![The Demo project with a plus button beside its menu](project.png)

To start another session in the same place, right-click a session in the
sidebar or open its **…** menu and choose **New session here**. This works
for pinned sessions and sessions outside projects too. It uses the parent’s
defaults without copying the conversation.

To search across projects, press **Cmd+K** (**Ctrl+K** on Windows and Linux)
or tap **Search**, then choose **New session in project…**. Type a project
name or parent path and press **Enter**, or select **No project** for Global.
The picker lists your five most recent projects first, followed by the rest
alphabetically. Recent project IDs are saved locally per person and device.

All three shortcuts open Pi Roam’s composer where you have permission to
start sessions. Nothing is created until you send the first message.

## Install

For the latest published release, use **npm (recommended)**. In Pi Roam,
open **Plugins > Add plugin** and enter:

```text
npm:pi-roam-quick-session
```

Or use the CLI:

```sh
pi-roam plugin install npm:pi-roam-quick-session
```

You can use either of these sources instead, in the same dialog or CLI command:

- **Pin a release:** `npm:pi-roam-quick-session@1.0.0`
- **Install from GitHub:** `git:github.com/rolandkakonyi/pi-roam-quick-session`

Use one source at a time. If you already installed Quick session from a local
folder, remove that source before switching. Turn the plugin off to restore
the standard sidebar. Existing sessions are unaffected.

## Compatibility

Requires Pi Roam 1.10 or later in the 1.x series with Coding enabled. This
web-only plugin uses the project row's end slot and Pi Roam's own session
opener. Only one plugin can customize project rows through this slot at a time.

See [Contributing](https://github.com/rolandkakonyi/pi-roam-quick-session/blob/main/CONTRIBUTING.md)
for local setup and tests.
