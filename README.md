# Persistent Chat Tabs for Hermes Desktop

Open several blank chats before typing anything. Click **+** once for each draft, then switch between them without sending a message. Clicking a conversation in the sidebar opens a tab or focuses its existing tab.

[Download the install ZIP](https://github.com/nanan00/persistent-chat-tabs/releases/latest/download/persistent-chat-tabs.zip) · [Releases](https://github.com/nanan00/persistent-chat-tabs/releases) · [Report an issue](https://github.com/nanan00/persistent-chat-tabs/issues)

## Install

1. Review `plugin.js` before installing. This is an unofficial, manually installed extension, not a reviewed Hermes Market listing. Desktop plugins run with renderer privileges.
2. Extract **persistent-chat-tabs.zip** into the `desktop-plugins` directory of your active Hermes profile. The file must end up at `<HERMES_HOME>/desktop-plugins/persistent-chat-tabs/plugin.js`, with no extra folder level. The release ZIP already contains the correctly named folder. No build or npm install is needed.
3. In Hermes Desktop, open the command palette and choose **Reload desktop plugins** if the button does not appear automatically. Open a conversation and click the **+** beside the chat controls twice. You should see two separate new tabs.

## Controls

| Action | Result |
| --- | --- |
| Click **+** | Create an independent draft even if another is blank. |
| Click a sidebar chat | Open or focus that conversation. Native modifier gestures and row menus stay available. |
| Click **New chat** | Request a tab in the single-agent sidebar. Multi-agent selectors retain native behavior. |
| Alt-click a tab | Pin or unpin it while scrolling, space permitting. This does not protect it from closing. |
| Mouse wheel over an overflowing chat strip | Scroll horizontally. |
| Hover over a long title with three or more chat tabs | Scroll to the end, pause two seconds and repeat. Move away to reset. Respects reduced motion. |

Under **Settings → Plugins → Persistent Chat Tabs**, turn features on or off independently. Compact mode uses 144 px for ordinary tabs and pins use 94 px. Hermes still handles drag ordering, activity indicators, closing tabs, and restoring sessions and drafts.

### Optional: use Ctrl+T for independent drafts

The built-in **New session tab** takes priority over the plugin's **New independent chat tab**. The toolbar button works without changing any shortcuts. To switch on Windows, open Keyboard Shortcuts (`Ctrl+/`), note your existing bindings, move **New session tab** to `Ctrl+Alt+Shift+T` if free, and confirm **New independent chat tab** has `Ctrl+T`. The alternate shortcut retains native draft reuse. The installer does not change your shortcuts.

## Compatibility and data

Tested in the redesigned chat layout on Windows with [this Hermes Desktop revision](https://github.com/NousResearch/hermes-agent/tree/0d1146454c1f98757ec420f14ab480c29dc8367e/apps/desktop). Other builds and platforms are unverified. The plugin reads internal DOM elements and React component properties to use the native center-drop action. A Hermes update may break this integration or cause the default draft-reuse behavior to return. Check the selected agent and workspace before sending.

Hermes owns message history and draft recovery. In a manual test, three separate unsent drafts retained their respective text across a full app restart. This is not a backup or a guarantee of recovery after closing individual tabs. The plugin stores preferences and pinned tab IDs in plugin storage, reads keyboard overrides, and makes no independent network requests.

## Remove

Restore any shortcuts you changed, move the `persistent-chat-tabs` folder out of `desktop-plugins`, and reload desktop plugins. No Hermes core files need to be edited.

## Developer checks

From the source repository, with Node 22.12+, Chrome, and `HERMES_HOME` pointing to a Hermes source installation with Desktop development dependencies under `hermes-agent/apps/desktop/node_modules`, run:

```sh
node --check plugin.js
node test.cjs
node hover.test.cjs
```

The first fixture checks event routing with jsdom. The second uses Playwright and Chrome for layout, masking, scrolling and timing. Neither replaces a live restart test.

## Related plugins

[Click to Send](https://github.com/nanan00/click-to-send) makes Enter insert a new line and keeps the chat editor compact. Use the Send button to submit.

[Left Navigation Toggle](https://github.com/nanan00/left-nav-toggle) hides the full navigation column for more tab space. Neither plugin requires the other.

[MIT license](LICENSE)
