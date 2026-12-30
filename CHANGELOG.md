# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.81.1] - 2026-12-30

### Changed

- The main copy button of Claude's replies has a label too, `⧉ plain`, like `⧉ jira` and `⧉ gitlab` beside it; it still copies the message as written.

## [1.81.0] - 2026-12-25

### Added

- Claude's replies have a third copy button in the fullscreen terminal, `⧉ gitlab`, beside `⧉ jira` and `⧉`: a click copies the whole message as GitLab's markdown, ready to paste into a merge request, an issue or a comment. Line breaks stay, `<tags>` outside code do not vanish, and an `@name` notifies nobody.

## [1.80.0] - 2026-12-25

### Added

- Claude's replies have a second copy button in the fullscreen terminal, `⧉ jira`, beside `⧉`: a click copies the whole message as Jira's markup (headings, lists, tables, code blocks, quotes, links), ready to paste into a description or a comment.

### Changed

- The copy buttons of Claude's replies never cover the text: where the first line reaches them, they stand on a row of their own above it.

## [1.79.0] - 2026-12-22

### Added

- Every table in Claude's reply has copy buttons over it in the fullscreen terminal, `⧉ md`, `⧉ tsv`, `⧉ csv` and `⧉ jira`: a click copies that table alone, whole even where it is wrapped or does not fit the screen, as its markdown, as TSV or CSV for a spreadsheet, or as Jira's table markup, and shows `✓` for a moment.

## [1.78.1] - 2026-12-22

### Fixed

- The choices made with the mod's commands and buttons are saved again: they stay after a reload and in new sessions, instead of holding for the current session alone.

## [1.78.0] - 2026-12-22

### Added

- The prompt history pane has a switch in its header, `⤢ full` / `⤡ side` (key `f`), that moves it over the whole window or back beside the chat and saves the choice in the `historyView` option.

## [1.77.0] - 2026-12-22

### Added

- The agents line says when the session waits for your answer and on what, as `main:waiting for you:permission prompt`, instead of a running tool; a dialog you opened yourself does not count.
- Clawd waves while the session waits for your answer, in the status line and as a sprite, whatever animation is picked.

## [1.76.0] - 2026-12-22

### Added

- The prompt history pane can take the whole window in the fullscreen terminal: the `historyView` option and `/daiver-prompt-view:history:view [side|full]`, `side` by default; Esc, or a click on a message, brings it back beside the chat.

## [1.75.0] - 2026-12-22

### Added

- The status line shows after `pch` whether the session's prompt cache is warm and for how long, as `(warm:42m)`, or `(cold)` once it has expired; on by default, the `statuslineCache` option and `/daiver-prompt-view:statusline:show-cache [on|off]` turn it.

## [1.74.0] - 2026-12-16

### Changed

- The theme buttons stand in a row of their own, always the last one above the prompt: under the switches, and under the status line's panel and Clawd when they are there.

## [1.73.2] - 2026-12-16

### Changed

- The counter of commits the branch is behind the remote's main branch on the git line has an up arrow: `⇡N` instead of `⇣N`.

## [1.73.1] - 2026-12-15

### Changed

- The git line shows `⇣N` (the letter N, as in `+N/-N`) when the branch is up to date with the remote's main branch, instead of showing nothing.
- The `⇣N` counter on the git line stands one space apart from the branch's name.

## [1.73.0] - 2026-12-15

### Added

- The git line shows `⇣N` after the branch's name when the branch is N commits behind the remote's main branch (`main` or `master`, as of the last fetch).

## [1.72.1] - 2026-12-10

### Changed

- `/daiver-prompt-view:mod:doctor` has a `start` line: whether every part of the mod started with the session, and the reason for any that did not.

### Fixed

- The status line panel is no longer left empty, with Clawd alone in it, in a session that started before Claude Code was ready: the panel, Clawd's timer, the agents line and the prompt history now start whatever the moment.

## [1.72.0] - 2026-12-10

### Added

- The buttons row has a `▤ panel` switch (key `p`) in the terminal: a press moves the status line into the panel above the prompt and back under the prompt.
- The status line panel's frame lights up a little while the pointer is over it, as the buttons row's frame does, in a lighter shade of each theme's frame color.

## [1.71.0] - 2026-12-10

### Added

- The status line can be a panel above the prompt: the `panel` option and `/daiver-prompt-view:statusline:panel [on|off]` draw its lines, the same text, colors and view, in one frame with the sprite Clawd beside them, the buttons row over the panel in a frame of its own, and nothing under the prompt; off by default.
- In the panel Clawd is always a sprite, whatever his style; with the panel off, his style holds again.
- `/daiver-prompt-view:mod:doctor` has a `panel` line: the status line outputs the panel took, its draws and the width the status line is drawn for, so an empty panel shows where it stalls.

## [1.70.3] - 2026-12-10

### Changed

- `/daiver-prompt-view:mod:doctor` has a `sprite` line: whether the sprite Clawd moves, when his timer last ticked, and how many repaints were sent, taken, refused or are still waiting, so a frozen sprite shows where it stalls.

### Fixed

- A sprite Clawd whose animation stopped on its own starts moving again within a few seconds, without waiting for Claude's next turn.

## [1.70.2] - 2026-12-10

### Fixed

- The README's settings example shows Clawd's style at its default, `text`.

## [1.70.1] - 2026-12-10

### Changed

- The sprite's `matrix` animation ends smoothly: the rain thins out drop by drop, Clawd's pixels fall back from above and land in place, the rain's color fading into his own, and he stands still a moment before the next cycle.

### Fixed

- The sprite goes back to rest as soon as Claude's turn ends, an interrupted one too, instead of staying frozen mid-animation; the next turn plays its animation from the start.

## [1.70.0] - 2026-12-10

### Added

- Clawd can be a sprite of pixels: with the new `clodikStyle` option set to `sprite` (or `/daiver-prompt-view:clodik:style sprite`) he stands at the right end of the row above the prompt, in the terminal, and moves smoothly, ten frames a second, a pixel at a time, playing the same animations in the theme's colors; the status line then leaves him out. `text`, the default, keeps him in the status line.

## [1.69.1] - 2026-12-09

### Changed

- A code block's copy button stands at the block's left, beside its first line, instead of at its right.

## [1.69.0] - 2026-12-09

### Added

- A code block's copy button copies a console example as commands ready to run: in a shell block written as a session, with `$ ` or `% ` before each command, it copies the commands alone, without the prompts and the output between them; a command continued with a trailing `\` is kept whole.

## [1.68.0] - 2026-12-09

### Added

- Every code block in Claude's reply has a copy button, `⧉`, at its right in the fullscreen terminal: a click copies that block's code alone, without the fence and the language name, and shows `✓` for a moment.

## [1.67.0] - 2026-12-02

### Added

- A fifth color theme, `2077`: Cyberpunk 2077's yellow label, every line and frame in the brand's yellow (toned down a little) on near black, amber and ochre for the quieter parts, the game's cyan for replies and what is running, its red for removed lines and git flags; pick it with the `theme` option, `/daiver-prompt-view:view:theme 2077` or its theme button.

### Fixed

- The README's welcome logo colors table has a proper header again, and the `pink` theme's description there matches its cool pinks.

## [1.66.0] - 2026-12-02

### Added

- The `themeButtons` option and `/daiver-prompt-view:chat:show-theme-buttons [on|off]`: the theme buttons in the buttons row are shown only on request.

### Changed

- The theme buttons are hidden by default; turn them on with the `themeButtons` option or `/daiver-prompt-view:chat:show-theme-buttons on`.

## [1.65.0] - 2026-12-02

### Added

- The buttons row has a button per color theme (`theme: default`, `theme: matrix`, `theme: cyberpunk`, `theme: pink`), the current one marked: a press switches the theme, as `/daiver-prompt-view:view:theme` does; a new theme gets its own button by itself.

## [1.64.2] - 2026-12-02

### Changed

- The `cyberpunk` theme is easier on the eyes: its brightest colors (neon red, cyan, yellow, hot pink, mint and the light text) are toned down, keeping the same look.

## [1.64.1] - 2026-12-01

### Changed

- The `pink` theme is a cool pink now: magenta, orchid, lilac and lavender pinks leaning to blue, with no peach or salmon left; removed lines and git flags are a deep magenta.

## [1.64.0] - 2026-12-01

### Added

- A fourth color theme, `pink`: every line and frame in bright, saturated pinks on a dark ground (rose, blush, peach, orchid and lilac pink, told apart by brightness and a shift of hue), with raspberry for removed lines and git flags; pick it with the `theme` option or `/daiver-prompt-view:view:theme pink`.

## [1.63.0] - 2026-12-01

### Added

- A third color theme, `cyberpunk`: every line and frame in Cyberpunk 2077's neon red-pink on near black, with cyan for Claude's replies and what is waiting, yellow for git flags, the sha and the spinner, and neon mint for added lines; pick it with the `theme` option or `/daiver-prompt-view:view:theme cyberpunk`.

## [1.62.1] - 2026-12-01

### Changed

- In the `matrix` theme the frame around the spinner line is mid green instead of lime, which read as yellow.

## [1.62.0] - 2026-12-01

### Added

- The welcome logo at the top of a session (Clawd, `Claude Code` and the version, the model and the plan, the folder) follows the color theme: Claude Code's own colors in `default`, phosphor greens in `matrix`.
- The notice line under the logo (`Using … · /model`) follows the theme too, its words and its slash command each in a color of their own.

## [1.61.0] - 2026-12-01

### Added

- A second color theme, `matrix`: every line and frame in the film's phosphor greens on black, told apart by brightness, mint and lime, with red kept for removed lines and git flags; pick it with the `theme` option or `/daiver-prompt-view:view:theme matrix`.

## [1.60.1] - 2026-11-24

### Added

- `/daiver-prompt-view:mod:doctor` reports whether the hook that gives a fork its output style on the agents line runs, or which plugin passes it by.

## [1.60.0] - 2026-11-24

### Added

- Each subagent's line in the agents line shows, right after `->`, the model, effort and output style it runs with, as `(opus-5.5:high:none)`.

## [1.59.1] - 2026-11-23

### Changed

- The weekly all-models limit's reset after `rst`, `(all: …)`, is a lighter slate blue-gray.

## [1.59.0] - 2026-11-23

### Added

- After `rst`, the date and time the weekly all-models limit resets, in slate blue-gray, as `(all: 25-11-2026 09:30)`.

## [1.58.0] - 2026-11-23

### Added

- Two views of the status line's usage bars, set by the `statuslineView` option or `/daiver-prompt-view:statusline:view`: `line-view`, the default (`ctx`, `lmt`, `rst`, `pch` on one line, no block around Clawd), and `block-view` (the block between rules, Clawd in his own block, as before).

## [1.57.5] - 2026-11-23

### Changed

- In the usage block `pch` and `lmt` trade places: `ctx` and `lmt` on the first line, `pch` and `rst` on the second, so the limits stand in one column.

## [1.57.4] - 2026-11-23

### Changed

- Clawd's block is a cell wider on each side, so he keeps clear of its edges while he moves.

## [1.57.3] - 2026-11-23

### Changed

- The Fable limit's reset after `rst` has a space after the colon, as `(fable: 27-11-2026 02:00)`.

## [1.57.2] - 2026-11-23

### Changed

- The usage block's lines start at the frame's left border, as long there as its top and bottom borders, so the block's corners look rounded.

## [1.57.1] - 2026-11-23

### Changed

- The usage block's lines leave a blank cell at the left end too, as at the right one, with the frame's left border unbroken beside them.

### Fixed

- A change to the status line shows within a few seconds of `/reload-plugins`, even when the reload does not start the session again.

## [1.57.0] - 2026-11-23

### Changed

- The usage bars are a block of their own inside the status line, between two lines drawn across it with blank ends, so the block looks rounded: `ctx` and `pch` on the first line, `lmt` and `rst` on the second, their second columns lined up.
- Clawd has a block of his own at the right of the status line, set apart by a line of the frame from top to bottom.

## [1.56.0] - 2026-11-23

### Added

- The Fable limit's reset date and time show after `rst`'s reset time in the same purple brackets, as `rst ██████░░░░ 1h56m (at 17:48) (fable:27-11-2026 02:00)`, whenever the Fable limit is shown.

## [1.55.0] - 2026-11-23

### Added

- The weekly Fable limit used shows on the status line in purple brackets of its own after the weekly limit, as `lmt ████░░░░░░ 43% (12%) (fable:23%)`, with its reset date and time when `statuslineWeekReset` is on; it is left out when the account has no Fable limit.

## [1.54.3] - 2026-11-22

### Fixed

- With several sessions open, the 5-hour and weekly limits on the status line read the same in all of them: each shows the newest figures any session has received, so an idle session no longer shows a lower, outdated percentage.

## [1.54.2] - 2026-11-21

### Fixed

- With several sessions open, turning the frames (or another status line option) on or off in one no longer makes the status line's frame in the others flicker on and off: each session's status line follows its own options.

## [1.54.1] - 2026-11-21

### Changed

- The session's cost at the end of the status line's first line is labelled `cost:` instead of `cash:`, as `<in:1.2M·out:85k·cost:$4.31>`.

## [1.54.0] - 2026-11-21

### Added

- The `statuslineWeekReset` option and `/daiver-prompt-view:statusline:show-week-reset [on|off]` show or hide the weekly limit's reset date and time in `lmt`'s brackets.

### Changed

- By default the weekly limit shows only its percentage, as `(12%)`; the reset date and time appear with the new option on.

## [1.53.0] - 2026-11-21

### Changed

- The weekly limit's reset after `lmt` shows the local time of day after the date, as `(12% -> 25-11-2026 09:30)`.

## [1.52.1] - 2026-11-20

### Changed

- The 5-hour limit's reset time after `rst` reads as `(at 17:48)` instead of `(at 17h48m)`.

## [1.52.0] - 2026-11-20

### Added

- The status line shows the weekly limit beside the 5-hour one: its percentage used and the date it resets, as dd-mm-yyyy, in brackets after `lmt`, as `(12% -> 25-11-2026)`.

## [1.51.5] - 2026-11-19

### Fixed

- The status line keeps updating, its times included, while many subagents are at work: only the transcripts that grew are read for the token totals.

## [1.51.4] - 2026-11-19

### Fixed

- The session's token totals are counted again only when a transcript has grown: while the session and its subagents write nothing, the status line reads none of them.

## [1.51.3] - 2026-11-19

### Fixed

- The status line takes about a tenth of the CPU it took: with many sessions open at once it no longer loads the computer, and while a session stands idle its last drawing is shown again, refreshed at least every 5 seconds.
- A session name or folder with a backslash in it is shown as written, not cut or garbled.

## [1.51.2] - 2026-11-18

### Changed

- A subagent's current work, in the parentheses at the end of its line, is shown in gray.

## [1.51.1] - 2026-11-18

### Fixed

- The status line keeps updating in a long session with many subagents at work: the session's token totals are counted only from what was added since the last refresh, instead of reading every transcript again each second.

## [1.51.0] - 2026-11-17

### Added

- The frame around the row of buttons turns a lighter red while the pointer is over it, and back as the pointer leaves.

## [1.50.1] - 2026-11-17

### Changed

- The mod's description names what it gives you: live agents, usage limits and git state under the prompt, a framed chat with copy buttons, and the prompt history pane.

## [1.50.0] - 2026-11-17

### Added

- The `agentActivityLength` option: how many characters of a subagent's current work its status line row shows (40 by default, 0 hides it).

## [1.49.0] - 2026-11-17

### Added

- Each subagent's line in the status line shows what it works on now, its last tool call (`Bash(git status)`, `Read(/path)`), in parentheses after its task.

## [1.48.2] - 2026-11-17

### Fixed

- A resumed or forked session shows its subagents, shells and monitors in the agents line again: the line followed the session's old id and stayed idle.

## [1.48.1] - 2026-11-16

### Changed

- The history pane shows a tool call as one line again (its first line, up to 80 characters, `…` past them), as before 1.47.3; its copy button still copies the call with its whole result.

## [1.48.0] - 2026-11-16

### Added

- A group of tool calls folded into one line (`Ran 5 commands`) sits in the tool calls' frame too; expanded, each call keeps its own.

## [1.47.3] - 2026-11-16

### Changed

- The history pane shows a tool call's command whole: a multi-line one with every line and a long one in full, instead of its first line cut with `…`.

## [1.47.2] - 2026-11-16

### Changed

- The row of buttons above the prompt sits in a frame of its own color in the theme (a muted dark red in the default one), hidden with the other frames.

## [1.47.1] - 2026-11-16

### Fixed

- Closing the history pane with its × turns the history option off, so the `≡ history` button shows `off` at once.

## [1.47.0] - 2026-11-16

### Added

- A copy button on every message of the history pane, as on the chat's boxes: it copies the whole message (a prompt, a command with its output, Claude's whole text, a tool call with its result), not the short form the pane shows.

## [1.46.2] - 2026-11-16

### Fixed

- With several sessions open, an option changed in one (the frames, the theme, Clawd, ...) holds in the status line of every session, instead of flickering back to another session's old value.

## [1.46.1] - 2026-11-16

### Changed

- The buttons above the prompt are always gray, on and off alike, in a color of their own in the theme.

## [1.46.0] - 2026-11-16

### Added

- A row of buttons above the prompt: `▣ borders` shows or hides the frames, `≡ history` opens or closes the prompt history pane, each showing where it stands; a click or its key (`b`, `h`) presses it.
- An option and a command to hide or show that row of buttons.
- The doctor tells whether the row of buttons is drawn, or which part of it a plugin above takes away.

## [1.45.0] - 2026-11-14

### Added

- The doctor names the plugin that skips the mod's hooks, as Claude Code's notices in the session say, and tells who can let those hooks through.

## [1.44.0] - 2026-11-14

### Added

- A command that checks what of the mod works in the session: which of its hooks an organization's plugin passes by, the status line padding drawn, and where auto memory is read from.

## [1.43.3] - 2026-11-14

### Fixed

- `automemory` on the first line is read from the settings files when an organization's plugin refuses the mod's settings read, and shows `?` when nothing could be read instead of a guessed `on`.

## [1.43.2] - 2026-11-14

### Fixed

- The status line's frame fits the padding Claude Code really draws with, also when an organization's plugin keeps the padding option from applying; the debug log then says so.

## [1.43.1] - 2026-11-14

### Changed

- The development rules: a change is committed and pushed only with the maintainer's yes, a commit per finished feature and one push for a set of them.

## [1.43.0] - 2026-11-14

### Changed

- Clawd plays the Matrix animation by default instead of a random one; `random` stays a choice.

## [1.42.0] - 2026-11-14

### Added

- A click on the history pane's scrollbar scrolls the list there, the row under the pointer highlighted.
- Arrows at the ends of the history pane's scrollbar move the list a message at a time.

## [1.41.1] - 2026-11-14

### Changed

- The context's size beside the context bar is lavender instead of Clawd orange in the default theme.

## [1.41.0] - 2026-11-14

### Added

- An option and a command to show or hide the session's tokens and cost on the first line, shown by default; with no argument the command toggles them.

## [1.40.1] - 2026-11-14

### Fixed

- `in` and `out` on the first line count the whole session's tokens, subagents included, instead of the last request's alone.

## [1.40.0] - 2026-11-14

### Added

- The context bar shows the context's size in tokens beside its percentage, as `37% (74k/200k)`.
- The context's size beside the context bar has its own theme color, Clawd orange by default, as the 5-hour window's reset time.
- The first line ends with the session's tokens and cost, as `<in:1.2M·out:85k·cash:$4.31>`.

## [1.39.2] - 2026-11-14

### Changed

- Bumped version to 1.39.2.

## [1.39.1] - 2026-11-14

### Changed

- The copy button `⧉` stands a column in from the frame's right border instead of pressed against it.

## [1.39.0] - 2026-11-14

### Added

- The copy button `⧉` on every framed box in the transcript: a tool call's frame copies the call and its result (a Bash call as `$ command` with its output), a slash command's frame copies its output.

## [1.38.0] - 2026-11-13

### Added

- A copy button `⧉` in the top right corner of your prompts' and Claude's replies' frames: a click copies the message's text, without the frame, and shows `✓` for a moment (in the fullscreen terminal).

## [1.37.5] - 2026-11-13

### Fixed

- A tool call the transcript shows nothing for no longer leaves an empty frame of two lines; its frame comes back once the call shows something.

## [1.37.4] - 2026-11-13

### Fixed

- Tables in Claude's framed replies fit inside the frame: their right edge is no longer cut and their corners no longer wrap to the next line.

## [1.37.3] - 2026-11-12

### Fixed

- A running subagent's tool calls under its row show as text again, not as two empty frame lines.

## [1.37.2] - 2026-11-12

### Added

- This changelog, and the rule that every change, a minor one too, is a new version with its entry here.

## [1.37.1] - 2026-11-12

### Changed

- Toasts are off by default.

## [1.37.0] - 2026-11-12

### Added

- The history pane lists the slash commands you run, with a glimpse of their output.

## [1.36.3] - 2026-11-12

### Added

- Toasts when Claude finishes a task and when a slash command completes, with an option and a command to turn them on or off.

## [1.34.0] - 2026-11-12

### Changed

- A history message under the pointer changes its frame style as well as its color.

## [1.33.3] - 2026-11-12

### Changed

- The history pane's hover color has its own theme setting; message frames share their colors with the chat.

## [1.33.2] - 2026-11-12

### Added

- Claude's answers and tool calls in the history pane, laid out as a chat, and a mode to show the whole story, prompts only or answers only.

## [1.32.0] - 2026-11-12

### Added

- The status line's padding is a setting of the mod, so it no longer has to be set by hand.

## [1.31.5] - 2026-11-12

### Fixed

- No blank line under the top border of reply, tool call and spinner frames.

## [1.31.0] - 2026-11-12

### Changed

- The status line's frame follows the status line's padding.

## [1.30.0] - 2026-11-12

### Changed

- The agents line is always shown, idle until the session has agents of its own.

### Removed

- The RAM/CPU line.

## [1.27.0] - 2026-11-12

### Changed

- The dotted frame style is named dashed.

## [1.26.0] - 2026-11-12

### Added

- A choice of frame style: dotted or a solid line.

## [1.25.0] - 2026-11-09

### Added

- The chat's frames can be turned off on their own.

## [1.24.0] - 2026-11-09

### Added

- The status line's frame can be turned off on its own.

## [1.21.3] - 2026-11-09

### Fixed

- Reply, tool call and spinner frames draw Claude Code's own rows unchanged.

## [1.21.2] - 2026-11-09

### Fixed

- No blank line under the top border of reply frames.

## [1.21.1] - 2026-11-09

### Changed

- The mod raises no toasts; what it has to say goes to the debug log.

## [1.21.0] - 2026-11-09

### Added

- One switch for every frame, the status line's included.

## [1.20.1] - 2026-11-09

### Changed

- The spinner's frame takes the output style's color.

## [1.20.0] - 2026-11-09

### Added

- A scrollbar in the history pane.

### Changed

- An option that cannot be saved holds for the session and says so.

## [1.19.0] - 2026-11-09

### Changed

- The history pane's header stays in place while its list scrolls.

## [1.18.1] - 2026-11-09

### Changed

- The history pane sits on a darker background.

## [1.18.0] - 2026-11-09

### Added

- The history message under the pointer is highlighted.

## [1.17.2] - 2026-11-09

### Changed

- The history pane shows the newest prompt first.

## [1.17.1] - 2026-11-09

### Fixed

- A press on a history message finds its prompt even when it is off screen.

## [1.17.0] - 2026-11-09

### Added

- A press on a history message scrolls the chat to that prompt.

## [1.16.1] - 2026-11-09

### Changed

- The history pane's own frame shows only while it is empty.

## [1.16.0] - 2026-11-09

### Changed

- Each prompt in the history pane is a framed message with its time.

## [1.15.0] - 2026-11-09

### Added

- The history pane lists every prompt of the session, earlier ones included.

## [1.14.0] - 2026-11-09

### Added

- The prompt history pane, with a command to show or hide it.

## [1.13.1] - 2026-11-09

### Changed

- The spinner's frame is green in the default theme.

## [1.13.0] - 2026-11-09

### Added

- Slash command output in a frame.

## [1.12.1] - 2026-11-09

### Fixed

- No blank line under the top border of tool call and spinner frames.

## [1.12.0] - 2026-11-09

### Added

- The spinner line in a frame.

## [1.11.1] - 2026-11-09

### Changed

- Tool call frames are dark violet in the default theme.

## [1.11.0] - 2026-11-09

### Added

- Tool calls in a frame.

## [1.10.0] - 2026-11-09

### Added

- Claude's replies in a frame.

## [1.9.0] - 2026-11-09

### Added

- The status line in a frame, Clawd inside it.

## [1.8.1] - 2026-11-08

### Fixed

- The prompt frame holds plain text, without the highlight of Claude Code's own row.

## [1.8.0] - 2026-11-08

### Added

- Your prompts in a frame.

## [1.7.0] - 2026-11-08

### Changed

- The RAM/CPU line's command toggles it when given no value.

## [1.6.1] - 2026-11-08

### Changed

- The matrix rain is Clawd orange in the default theme.

## [1.6.0] - 2026-11-08

### Added

- Clawd's matrix animation.

## [1.5.0] - 2026-11-08

### Added

- A command to show or hide the RAM/CPU line.

## [1.4.2] - 2026-11-08

### Fixed

- A broken table row in the README.

## [1.4.1] - 2026-11-08

### Changed

- The RAM/CPU line is dimmer in the default theme.

## [1.4.0] - 2026-11-08

### Added

- Added and removed line counts on the git line.

## [1.3.2] - 2026-11-08

### Changed

- The README's settings example is easier to read.

## [1.3.1] - 2026-11-08

### Changed

- New default theme colors for effort, output style and the RAM/CPU line.

## [1.2.1] - 2026-11-08

### Fixed

- RAM/CPU numbers without padding.

## [1.2.0] - 2026-11-08

### Changed

- The RAM/CPU line in white with dimmer numbers.

## [1.1.0] - 2026-11-08

### Added

- A RAM/CPU line under the usage bars.

## [1.0.0] - 2026-11-08

### Added

- The status line and the agents counters as one mod: model, session, modes, agents, usage bars, git state, Clawd and color themes.
