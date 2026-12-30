# daiver-prompt-view

A Claude Code mod that shows what your session is doing: a status line under
the prompt with live agents, usage limits and git state, a framed chat with
copy buttons, and a pane with your prompt history.

```
╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
│Opus 5.5 -> [demo] (sid:419e75ee) <stime:1h23m> <automemory:on> <in:1.2M·out:85k·cost:$4.31>                      │             │
│(effort:high) (outputstyle:Proactive) (thinkmode:thinking) (fastmode:false)                                       │             │
│⚙ main:thinking (1m13s) │ agents:2 (sub:1 sh:1 mon:0) -> pending:0 running:2 waiting:0 idle:0                     │   ▐▛███▜▌   │
│-> (haiku-4.5:low:none) Explore (time:1m01s) [Find lock index usages] (Grep(lock_index))                          │  ▝▜█████▛▘  │
│───────────────────────────────────────────────────────────────────────────────────────────────────────────────── │    ▘▘ ▝▝    │
│ctx ███░░░░░░░ 37% (74k/200k) | lmt ████░░░░░░ 43% (12%) (fable:23%)                                              │   2.1.303   │
│pch ████████░░ 85%            | rst ██████░░░░ 1h56m (at 17:48) (fable: 27-11-2026 02:00) (all: 25-11-2026 09:30) │             │
│───────────────────────────────────────────────────────────────────────────────────────────────────────────────── │             │
│ (08d3788a) main [+#?] | ~/Projects/demo                                                                          │             │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

It joins two former mods, [agent-prompt-view](https://github.com/0exp/claude-agent-prompt-view)
and [agent-count](https://github.com/0exp/claude-agent-count), with their history.

## The lines

The whole status line sits in a frame (dashed by default, a solid rounded line with `borderStyle` `line`) in the theme's `frame` color
(Clawd orange in `default`): as wide as the terminal when its width is known,
else as wide as the widest line. Clawd has a block of his own inside it at the
right border, set apart by a line of the frame from its top border to its
bottom one.

1. Model, session name, short session id, session time (`stime`, from the
   transcript's creation time), whether auto memory is on in this session
   (`automemory`, written by the hooks module: the status line's input has no
   such field; read from the settings files themselves when a plugin above
   refuses the mod's settings read, and `?` when nothing could be read, never a
   guessed `on`), and last the session's tokens and cost: `in` input and `out`
   output tokens of every request so far, subagents included, summed from the
   session's transcripts (`k` thousands, `M` millions), `cost`
   the cost in dollars at API prices, subagents included (on a subscription an
   estimate, not a bill); `<in:0·out:0·cost:$0.00>` before the first request.
   Hidden with the `statuslineUsage` option off
   (`/daiver-prompt-view:statusline:show-usage`).
2. Modes: reasoning effort, output style, thinking, fast mode (each only when known).
3. Agents (the `agents` feature):
   - `main`: the main loop: `thinking` while its turn runs, `tool:<name>` while
     one of its tool calls runs, `waiting` once the turn ended while background
     work is still pending, running or waiting, `idle` once the turn ended and
     nothing is in flight; `waiting for you:<what>` while the session waits for
     your answer (`waiting for you:permission prompt`, `waiting for you:input
     needed`), Clawd waving at you meanwhile; while it works, the time spent on the current prompt,
     e.g. `(1m05s)`; once idle, the last prompt's time, e.g. `(ltt:2m10s)`.
   - `agents`: everything in flight besides the main loop; `sub` subagents and
     teammates, `sh` background shell commands, `mon` monitors. While only the
     main loop works, `agents:main` replaces the zero.
   - `pending` / `running` / `waiting` / `idle`: the same work by state
     (finished, failed and killed ones are not counted).
   - `-> (<model>:<effort>:<outputstyle>) <type> (time:<run time>) [<task>] (<current work>)`:
     one line per live subagent or teammate, oldest first: what it runs with
     (its model, short, as `opus-5.5`; the effort set for it, else the one its
     last request carried; `-` while unknown; the output style: a fork's is the
     main conversation's, any other subagent's is `none`, as its own system
     prompt replaces the session's), its agent type (a teammate's name), how
     long it has been listed (from the first poll that listed it; starts over on
     a reload), the Agent call's `description`, cut to 60 characters, and what it
     works on now: its last tool call, as `Bash(git status)` or
     `Read(/path/to/file)` (the command's first line, the file, the pattern...),
     cut to the `agentActivityLength` option (40 characters by default, `0`
     hides it); left out until its first call.

   The line is always there: while a session has no state of its own yet (its
   start hook has not run, nothing was launched), the status line shows an idle
   main loop and zeros everywhere:
   `⚙ main:idle │ agents:0 (sub:0 sh:0 mon:0) -> pending:0 running:0 waiting:0 idle:0`.

   Agents come from `$.agent.list()`, polled every second. Shells and monitors
   are tracked from their `Bash` / `Monitor` calls and dropped on their task
   notification, `TaskStop`, or the `Stop` hook's `background_tasks` snapshot.
4. The usage block: two lines between two rules drawn across the panel, from
   the frame's left border to Clawd's block (or the right border without
   Clawd), each as long as the frame's top and bottom borders at the left,
   right against its unbroken left border (a rounded corner), and leaving a
   blank cell before Clawd's block; the first line `ctx` and `lmt`, the
   second `pch` and `rst`, so the limits stand in one column, their second
   columns starting at the same cell. The bars: `ctx` context window used, with its size in tokens in brackets
   (`37% (74k/200k)`: the last request's input over the window, `k` thousands,
   `M` millions; `(0/200k)` before the first request), `lmt` 5-hour rate limit used, then in brackets the weekly
   limit used (`43% (12%)`), and with the `statuslineWeekReset` option on
   (`/daiver-prompt-view:statusline:show-week-reset`) the local date and time it
   resets, `dd-mm-yyyy HH:MM` (`43% (12% -> 25-11-2026 09:30)`); a
   week that has already reset reads `(0%)`; no brackets while Claude Code sends
   no weekly limit), then, in purple brackets of their own, the weekly Fable
   limit used (`43% (12%) (fable:23%)`; with `statuslineWeekReset` on its reset
   too, `(fable:23% -> 27-11-2026 02:00)`; read from your plan's usage, as
   `/usage` shows it, every few minutes; no Fable brackets when your account has
   no Fable limit or is not signed in to Claude), `rst` time to
   its reset and, in orange, its local time (24-hour `HH:MM`), then, in the
   Fable limit's purple, the local date and time the Fable limit resets
   (`1h56m (at 17:48) (fable: 27-11-2026 02:00)`; only with the Fable brackets
   shown), and last, in slate blue-gray (the theme's `weekAll` color), the local
   date and time the weekly all-models limit (`/usage`'s "Current week (all
   models)") resets (`(fable: 27-11-2026 02:00) (all: 25-11-2026 09:30)`;
   whatever `statuslineWeekReset` says, left out while Claude Code sends no
   weekly limit or once it has reset), `pch` prompt
   cache hits of the last request, then whether the session's prompt cache is
   still warm and how long it stays so (`85% (warm:42m)`, in seconds under a
   minute), or, in orange, `(cold)` once it has expired and the next request
   has to write it again (nothing before the session's first response; hidden
   with the `statuslineCache` option off,
   `/daiver-prompt-view:statusline:show-cache`). The limits are your account's, so every
   open session shows the same `lmt` and `rst`: the newest figures any of them
   has received, not only those of its own last response (an idle session no
   longer lags behind a busy one). All four show from the start: before the
   first response in any session (or once the 5-hour window has reset) `lmt`
   is 0%, `rst` a whole 5h00m window and `pch` 0%.

   This is the `statuslineView` option's `block-view`
   (`/daiver-prompt-view:statusline:view block-view`). By default, in
   `line-view`, the four bars stand on one line instead, `ctx`, `lmt`, `rst`,
   `pch`, with no rules around them, and Clawd keeps no block of his own (no
   frame line beside him).
5. Git: short sha, branch, how far the branch is behind the remote's default
   branch (`feature-x ⇡3`: 3 commits on `origin/main` it does not have yet;
   `origin/HEAD`, else `origin/main`, else `origin/master`, as of the last
   `git fetch`; `⇡N` when it is up to date, nothing when there is no such
   remote branch), flags (`+` staged, `#` untracked, `?` unstaged),
   the lines added and removed in the diff against HEAD (`+12/-3`; `+N/-N`
   when the tree is clean) and the working directory.

## Clodik

Clawd sits at the right edge of the terminal, vertically centered, in Claude
orange, with the Claude Code version under its feet: as far from the edge as the
status line is from the left one. When the width (`$COLUMNS`) is unknown or too
narrow, it sits right next to the lines.

While Claude Code is busy (the agents line shows the main loop anything but
`idle`), Clawd moves: jump, spin around, sway, blink, cheer, wave, squash and
stretch, hop side to side, tap dance, shiver, fall to pixels and back, dissolve
into the Matrix's rain of glyphs and back. By default it plays the Matrix
(the `clodikAnimation` option); with `random`, a new random animation starts
every 8 seconds. A frame per refresh.

### Clawd as a sprite

With `clodikStyle` set to `sprite` (`/daiver-prompt-view:clodik:style sprite`),
Clawd leaves the status line and stands at the right end of the mod's row
above the prompt, beside the buttons (or alone there, with the buttons hidden),
as a sprite of pixels: 11 cells by 4, each cell four pixels in his theme's
colors (the welcome logo's Clawd and eyes). He moves smoothly, ten frames a
second, a pixel at a time: the same animations, by the same `clodikAnimation`
and `clodikAnimate` options; `matrix` melts him into the theme's rain of
falling pixels with fading trails, the rain thins out, and his pixels fall
back into place. When Claude's turn ends, by its answer or an interruption,
he is back at rest at once. The sprite is drawn in the terminal alone;
elsewhere the row has only its buttons. While the status line is a panel above
the prompt (the `panel` option), Clawd is a sprite in it whatever `clodikStyle`
says; with the panel off, `text` puts him back in the status line.

| `clodikStyle` | Where Clawd is | How he moves |
| --- | --- | --- |
| `text` (default) | at the status line's right edge, in glyphs | a frame a second |
| `sprite` | at the right end of the row above the prompt, in pixels; the status line without him | ten frames a second, a pixel at a time |

## The welcome logo and the notice line

The logo at the top of a session is drawn by the mod, line for line as Claude
Code draws it, in the theme's `welcome` colors:

```
 ▐▛███▛█   Claude Code v2.1.333
▝▜██████▀  Fable 5.2 with high effort · Claude Max
 ▝▝   ▝▝   ~/Projects/demo
```

| Part | Theme color | `default` (Claude Code's own) | `matrix` | `cyberpunk` | `pink` | `2077` |
| --- | --- | --- | --- | --- | --- | --- |
| Clawd | `welcome.clawd` | Clawd orange | bright green | neon red | cool rose | Cyberpunk yellow |
| his eyes, and what his body is painted over | `welcome.eyes` | black | near black green | near black red | near black plum | near black |
| `Claude Code` | `welcome.title` | bold white | bold green-white | bold pink-white | bold lavender white | bold pale yellow |
| the version | `welcome.version` | dim gray | muted green | dusty rose | muted mauve | khaki gray |
| the model, its effort and the plan | `welcome.model` | dim gray | mid green | salmon red | orchid pink | gold |
| the agent's name and the folder | `welcome.cwd` | dim gray | muted green | dusty rose | muted mauve | khaki gray |

The model and the plan share a line while they fit and take a line each in a
narrow terminal; a session run as an agent names it before the folder
(`@reviewer · ~/Projects/demo`). A warning about your access, an expired trial
and the Remote Control status stay Claude Code's own, on a dim line after the
logo.

The notice line under the logo (the model's source, a settings hint) is an
element of its own, in the theme's `notice` colors: its words in `notice.text`,
the slash command after them in `notice.command` (both dim gray in `default`;
muted green and mid green in `matrix`; dusty rose and cyan in `cyberpunk`; muted mauve and lilac pink in `pink`; khaki gray and cyan in `2077`):

```
Using Opus 5.5 (from settings) · /model
```

A theme switch redraws both at once.

## Your prompts, Claude's replies, tool calls, the spinner and command output

All of these frames, and the status line's, follow the `borders` option
(`/daiver-prompt-view:chat:show-borders`, see below); these ones also follow
`chatBorders` (`chat:show-chat-borders`), the status line's `statuslineBorders`
(`chat:show-statusline-borders`). How they are drawn, dashed (the default) or a
solid line, is the `borderStyle` option (`chat:border-style`).

Every prompt you send is drawn in the transcript inside a frame in the
theme's `prompt` color (Clawd orange in `default`). Only your own prompts are
framed: background task notifications and messages from other sessions keep the
plain row. Inside the frame the prompt is plain text, without the highlight the
bare row paints under it. The frame is drawing only, the stored message is
untouched, and a theme switch redraws it at once.

Claude's replies get a frame of their own, in the theme's `reply` color (neon
blue in `default`), around each text block as the transcript draws it. A
markdown table in a reply is fitted inside that frame on the terminal: each
column as wide as its widest cell while the room allows, its cells wrapping when
the frame is narrower, so its right edge and corners stay in place. So do
the tool calls' rows (`Bash(ls)` and the result), in the theme's `tool` color
(dark violet in `default`; a call the transcript shows nothing for gets no
frame, in the fullscreen layout, where the terminal says how tall a row is; a
group of calls Claude Code folds into one line, `Ran 5 commands`, is framed the
same, and once expanded (ctrl+o) each call has its own frame), and the spinner line of a running turn
(`Sauteing… (12s)`), in the theme's `spinner` color (the output style's yellow in `default`), and the output row
of a slash command (`/reload-plugins`, `/cost`, this mod's own commands), in the
theme's `command` color (gray in `default`).

In the fullscreen terminal every framed box of the transcript (your prompts,
Claude's replies, tool calls, slash commands' output) carries a copy button,
`⧉`, in its top right corner. A click puts the box's own text on the clipboard,
its markdown as written, with nothing of the frame:

| Frame | A click on `⧉` copies |
| --- | --- |
| Your prompt | the prompt as you typed it |
| A block of Claude's reply | labelled `⧉ plain` there: that block's text, its markdown (`**bold**`, tables, fences) as written; `⧉ jira` and `⧉ gitlab` beside it copy the block as Jira's markup and as GitLab's markdown |
| A Bash call | `$ <command>`, the whole command, then a blank line and its output (stdout, then stderr) once it ended |
| Any other tool call | the call as the history pane names it (`Read(/a/b.ts)`), then a blank line and its result (text as it is, else JSON) |
| A slash command's output | the text the command printed |

For a moment after the click the corner shows `✓`. On the main screen, which
takes no clicks, and with the frames hidden there is no button.

Claude's replies have two more buttons there, `⧉ jira  ⧉ gitlab  ⧉ plain`.
`⧉ plain` copies the block as written. A click on `⧉ jira`
copies the same block as Jira's wiki markup, for a description or a comment in
Jira's text mode. Where the reply's first line is long enough to reach the
buttons, they stand on a row of their own above it.

| In the reply | `⧉ jira` copies |
| --- | --- |
| `## Title` | `h2. Title` |
| `**bold**`, `*italic*`, `~~struck~~` | `*bold*`, `_italic_`, `-struck-` |
| `` `code` `` | `{{code}}` |
| `[docs](https://x.io)` | `[docs\|https://x.io]` |
| `- item`, nested `- item` | `* item`, `** item` |
| `1. item` | `# item`; a list that starts past 1 keeps its numbers as text |
| `- [ ] task`, `- [x] task` | `* ☐ task`, `* ☑ task` |
| `> quote` | `{quote}` around the text |
| `---` | `----` |
| a code block | `{code:sql}` in a language Jira highlights (TypeScript as `javascript`), else `{noformat}` |
| a table | `\|\|Key\|\|Value\|\|` and `\|a\|b\|` rows |

A click on `⧉ gitlab` copies the block as GitLab's markdown, for a merge request,
an issue or a comment. GitLab reads markdown itself, so most of the reply is
copied as written; what GitLab would show differently is adjusted:

| In the reply | `⧉ gitlab` copies |
| --- | --- |
| a line break inside a paragraph | the line with `\` at its end, GitLab's line break (it would join the lines otherwise) |
| `<id>` outside code | `\<id>`, since GitLab drops an unknown tag; `<br>`, `<details>`, `<summary>`, `<kbd>`, `<sub>`, `<sup>` stay |
| `@name` outside code | `\@name`, so nobody is notified by accident |
| text right under a table | a blank line between them, so the text is not taken for a row |
| `#12`, `!34` | as written: GitLab links them to the issue and the merge request |
| headings, lists, tasks, quotes, tables, code blocks | as written |

Each code block in Claude's reply has a `⧉` of its own, at its left, in a
column beside the code's first line, so it never covers a line. A click copies that block's
code alone, without the fence and the language name; the reply's corner still
copies the whole reply:

````
Install it:

```sh
npm install
npm test
```
````

| Click | Copied |
| --- | --- |
| `⧉` beside the code block | `npm install`<br>`npm test` |
| `⧉ plain` in the reply's corner | the whole reply, fence included |

A console example copies as commands ready to run. In a shell's block (`sh`,
`bash`, `zsh`, `fish`, `shell`, `console`, `terminal`, `shell-session`, or a
block with no language whose first line is a command) written as a session,
with `$ ` or `% ` before each command, the button copies the commands alone,
without the prompts and the output between them; a command continued with a
trailing `\` is kept whole:

````
```console
$ npm install
added 12 packages
$ git log \
    --oneline -3
abc123 fix
$ npm test
```
````

| Block | `⧉` copies |
| --- | --- |
| the session above | `npm install`<br>`git log \`<br>`    --oneline -3`<br>`npm test` |
| ` ```bash ` with no `$ ` prompts (a script) | its lines as written |
| any other language (`php`'s `$a = 1;` too) | its lines as written |

An empty code block gets no button. Like the corner's, the button is drawn in
the fullscreen terminal with the frames on.

Each table in Claude's reply has a row of copy buttons of its own, over it, one
per format. A click copies that table alone, and always the whole of it, even
where its cells are wrapped or cut to fit the screen:

```
⧉ md  ⧉ tsv  ⧉ csv  ⧉ jira
┌───────┬────────────┐
│ Key   │ Value      │
├───────┼────────────┤
│ alpha │ one, two   │
└───────┴────────────┘
```

| Click | Copies the table as | For |
| --- | --- | --- |
| `⧉ md` | its markdown, as Claude wrote it | another chat, a markdown editor |
| `⧉ tsv` | tab-separated values | pasting straight into Excel, Google Sheets, Numbers |
| `⧉ csv` | comma-separated values, a cell with a comma or a quote in `"` | a `.csv` file, an import |
| `⧉ jira` | Jira's wiki markup | a Jira description or comment in the text mode |

With `alpha` written as `` `alpha` `` and `one` as `**one**`, the table above copies as:

```
| Key | Value |              ⧉ md
| --- | --- |
| `alpha` | **one**, two |

Key,Value                    ⧉ csv
alpha,"one, two"

||Key||Value||               ⧉ jira
|{{alpha}}|*one*, two|
```

TSV and CSV hold each cell's plain text: bold, code and other marks are dropped,
a link leaves its label alone. In Jira's markup they become Jira's own: bold
`*x*`, italic `_x_`, code `{{x}}`, a link `[label|url]`, a struck text `-x-`.
Like the others, these buttons are drawn in the fullscreen terminal with the
frames on.

## Buttons

A row above the prompt with three switches, each showing where it stands (the
panel switch in the terminal alone, where the panel is drawn):

```
[ ▣ borders: on ] [ ≡ history: off ] [ ▤ panel: off ]
```

With the `themeButtons` option on (off by default;
`/daiver-prompt-view:chat:show-theme-buttons on`), a button per color theme
stands in a row of its own, the current one marked `●`. That row is always the
last one above the prompt: under the switches, and under the status line's
panel and Clawd when they are drawn there; it is framed as the switches' row is:

```
[ ▣ borders: on ] [ ≡ history: off ] [ ▤ panel: off ]
[ ● theme: default ] [ ○ theme: matrix ] [ ○ theme: cyberpunk ] [ ○ theme: pink ] [ ○ theme: 2077 ]
```

| Button | Key | A press |
| --- | --- | --- |
| `▣ borders` | `b` | shows or hides the frames, as `/daiver-prompt-view:chat:show-borders` does |
| `≡ history` | `h` | opens or closes the prompt history pane, as `/daiver-prompt-view:history:show` does |
| `▤ panel` | `p` | moves the status line into the panel above the prompt and back under the prompt, as `/daiver-prompt-view:statusline:panel` does |
| `theme: <name>` (with `themeButtons` on) | — (a click only) | switches every line and frame to that theme, as `/daiver-prompt-view:view:theme <name>` does; a press on the current one changes nothing |

There is a theme button for every theme the mod has: a theme added later gets
its own button with no further change.

Every button is drawn in the theme's `buttons` color (gray in `default`), on
and off alike: the label says which. The row sits in a frame of the theme's
`buttonsFrame` color (a muted dark red in `default`), dashed or a solid line as
`borderStyle` says, and bare while the frames are off (`▣ borders: off`). Under
the pointer the frame turns the theme's `buttonsFrameHover` color (a lighter red
in `default`) and turns back as the pointer leaves (in the fullscreen terminal,
where the mouse reaches Claude Code).

A click presses a button; so does its key while the row holds the focus
(ctrl+x tab, or a click on it). On the main screen, which takes no clicks, the
keys do. The row makes way for a survey, Claude Code's `[-]` (ctrl+x ctrl+a)
collapses it, and the `buttons` option (`/daiver-prompt-view:chat:show-buttons off`)
hides it.

## Toasts

Claude Code's own toast (on its notification bar, for 4 seconds) when your work
is done, so a look at the terminal is enough. Off by default: the `toasts`
option (`/daiver-prompt-view:toasts:show on`) turns them on.

| Toast | When |
| --- | --- |
| `Task complete` | Claude's turn ends with its answer: the task is done, or Claude waits for your reply. An interrupted turn, an API error and a subagent's turn raise none |
| `/-Command complete` | a slash command you ran has finished (a built-in one, another plugin's or this mod's own); a command that starts a turn for Claude ends with `Task complete` too |

## Commands

Every command sets the option of the same row in `/config` (so the choice stays
across sessions and reloads), answers at once, and never starts a model turn.
When the row cannot be reached (a plugin above filters the list, or this build
has no such row) the change holds for the session alone (the debug log says so; the mod raises
no toasts).
The prompt box's typeahead lists each command's values: type the command's
prefix (`/daiver-prompt-view:clodik:`) for ready rows such as
`/daiver-prompt-view:clodik:animation spin`, or the first letter of the value
after the command.

| Command | Arguments | Default | What it does |
| --- | --- | --- | --- |
| `/daiver-prompt-view:clodik:animate` | `on`, `off`, or nothing | `off` | Animate Clawd all the time (`on`) or only while Claude Code is busy (`off`); with no argument, toggles |
| `/daiver-prompt-view:clodik:animation` | an animation name, or nothing | `matrix` | Pick the animation Clawd plays; with no argument, shows the current one and the list |
| `/daiver-prompt-view:clodik:style` | `text`, `sprite`, or nothing | `text` | Draw Clawd in the status line (`text`) or as a sprite of pixels above the prompt (`sprite`); with no argument, shows the current one and the list |
| `/daiver-prompt-view:view:theme` | a theme name, or nothing | `default` | Pick the colors of every line (the agents line's included); with no argument, shows the current one and the list |
| `/daiver-prompt-view:history:show` | `on`, `off`, or nothing | `off` | Show (`on`) or hide (`off`) the pane with this session's prompts; with no argument, toggles |
| `/daiver-prompt-view:toasts:show` | `on`, `off`, or nothing | `off` | Show (`on`) or hide (`off`) the toasts (`Task complete`, `/-Command complete`); with no argument, toggles |
| `/daiver-prompt-view:history:mode` | `fullstory`, `questions`, `answers`, or nothing | `fullstory` | Pick what the history pane lists: prompts, commands and Claude's answers, prompts and commands alone, or answers alone; with no argument, shows the current one and the list |
| `/daiver-prompt-view:history:view` | `side`, `full`, or nothing | `side` | Open the history pane beside the chat (`side`) or in the whole window (`full`); with no argument, shows the current one and the list |
| `/daiver-prompt-view:chat:show-borders` | `on`, `off`, or nothing | `on` | Show (`on`) or hide (`off`) the frames around prompts, replies, tool calls, the spinner, command output and the status line; with no argument, toggles |
| `/daiver-prompt-view:chat:show-chat-borders` | `on`, `off`, or nothing | `on` | Show (`on`) or hide (`off`) the frames around prompts, replies, tool calls, the spinner and command output, the status line's left as it is; with no argument, toggles |
| `/daiver-prompt-view:chat:show-statusline-borders` | `on`, `off`, or nothing | `on` | Show (`on`) or hide (`off`) the frame around the status line alone; with no argument, toggles |
| `/daiver-prompt-view:chat:show-buttons` | `on`, `off`, or nothing | `on` | Show (`on`) or hide (`off`) the row of buttons above the prompt (borders, history, the themes when shown); with no argument, toggles |
| `/daiver-prompt-view:chat:show-theme-buttons` | `on`, `off`, or nothing | `off` | Show (`on`) or hide (`off`) a button per color theme, in a row of their own at the bottom of the buttons; with no argument, toggles |
| `/daiver-prompt-view:chat:border-style` | `dashed`, `line`, or nothing | `dashed` | Draw every frame dashed (`dashed`) or as a solid line (`line`); with no argument, shows the current one and the list |
| `/daiver-prompt-view:mod:doctor` | nothing | (none) | Check what of the mod works in this session: the hooks a plugin above may pass by and which plugin does it, the status line padding, the buttons row, the sprite, the panel, whether every feature started, where auto memory is read from |
| `/daiver-prompt-view:statusline:show-usage` | `on`, `off`, or nothing | `on` | Show (`on`) or hide (`off`) the session's tokens and cost at the end of the status line's first line; with no argument, toggles |
| `/daiver-prompt-view:statusline:show-week-reset` | `on`, `off`, or nothing | `off` | Show (`on`) or hide (`off`) the weekly limit's reset date and time after its percentage in `lmt`'s brackets; with no argument, toggles |
| `/daiver-prompt-view:statusline:show-cache` | `on`, `off`, or nothing | `on` | Show (`on`) or hide (`off`) the prompt cache's state after `pch`'s percentage, `(warm:42m)` or `(cold)`; with no argument, toggles |
| `/daiver-prompt-view:statusline:panel` | `on`, `off`, or nothing | `off` | Draw the status line as a panel above the prompt, a sprite Clawd beside its lines, the buttons row over it in its own frame, nothing under the prompt (`on`), or under the prompt again (`off`); with no argument, toggles |
| `/daiver-prompt-view:statusline:view` | `line-view`, `block-view`, or nothing | `line-view` | Draw the `ctx`, `lmt`, `rst` and `pch` bars on one line with no block around Clawd (`line-view`) or as a block between rules with Clawd in his own block (`block-view`); with no argument, shows the current one and the list |

### `/daiver-prompt-view:clodik:animate [on|off]`

Option `clodikAnimate` (Animate Clawd always), default `off`: Clawd moves only
while Claude Code is busy (the agents line's main loop is anything but `idle`).
While the session waits for your answer he waves, whatever the options say.

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:clodik:animate on` | Clawd animates all the time, busy or not: `Clawd now animates all the time.` |
| `/daiver-prompt-view:clodik:animate off` | Clawd animates only while busy: `Clawd now animates only while Claude Code is busy.` |
| `/daiver-prompt-view:clodik:animate` | toggles between the two |
| `/daiver-prompt-view:clodik:animate maybe` | nothing changes: `Usage: /daiver-prompt-view:clodik:animate [on\|off]` |

### `/daiver-prompt-view:clodik:animation [name]`

Option `clodikAnimation` (Clawd's animation), default `matrix`.

| Value | Animation |
| --- | --- |
| `random` | a random one of the others, a new one every 8 seconds, never the same twice in a row |
| `jump` | squash and jump |
| `spin` | turn around |
| `sway` | sway left and right |
| `blink` | blink |
| `cheer` | raise both arms |
| `wave` | wave one arm |
| `stretch` | squash and stretch |
| `hop` | hop side to side |
| `tap` | tap dance |
| `shiver` | shiver |
| `pixels` | fall to pixels and back |
| `matrix` (default) | fall to pixels, then the Matrix's rain of glyphs runs down the canvas, then back |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:clodik:animation spin` | Clawd plays `spin`: `Clawd now plays spin.` |
| `/daiver-prompt-view:clodik:animation random` | back to random: `Clawd now plays a random animation.` |
| `/daiver-prompt-view:clodik:animation` | shows the current one: `Clawd's animation: spin (one of random, jump, …)` |
| `/daiver-prompt-view:clodik:animation moonwalk` | nothing changes: `Usage: /daiver-prompt-view:clodik:animation [random\|jump\|…]` |

The animation plays while Clawd animates: while busy, or all the time with
`clodik:animate on`.

### `/daiver-prompt-view:clodik:style [text|sprite]`

Option `clodikStyle` (Clawd's style), default `text`.

| Value | Clawd |
| --- | --- |
| `text` (default) | glyphs at the status line's right edge, a frame a second |
| `sprite` | a sprite of pixels at the right end of the row above the prompt, ten frames a second, in the terminal; the status line leaves him out |

With the status line as a panel (`statusline:panel on`), Clawd is a sprite in
the panel whatever the style; the style is still saved and holds again once the
panel is off.

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:clodik:style sprite` | Clawd moves above the prompt: `Clawd is now a sprite above the prompt.` |
| `/daiver-prompt-view:clodik:style text` | back to the status line: `Clawd is now drawn in the status line.` |
| `/daiver-prompt-view:clodik:style text`, with the panel on | the style is saved, Clawd stays the panel's sprite: `Clawd's style is now text. While the status line is a panel, Clawd stays a sprite in it.` |
| `/daiver-prompt-view:clodik:style` | shows the current one: `Clawd's style: text (one of text, sprite)`; with the panel on and the style `text`, followed by ` While the status line is a panel, Clawd stays a sprite in it.` |
| `/daiver-prompt-view:clodik:style gif` | nothing changes: `Usage: /daiver-prompt-view:clodik:style [text\|sprite]` |

### `/daiver-prompt-view:view:theme [name]`

Option `theme` (Color theme), default `default`.

| Value | Colors |
| --- | --- |
| `default` (default) | white, gray, fuchsia (ctx), lavender (the context's size beside it), sky blue (lmt), purple (the Fable limit's brackets, in lmt and rst), light green (rst), Clawd orange, gray-green (pch), khaki (sha), violet (branch), coral (flags), light green (+added), coral (-removed), Clawd orange (the matrix rain, the frame around your prompts, in the chat and in the history pane, and the frame around the status line too), neon blue (the frame around Claude's replies, in the chat and in the history pane), dark violet (the frame around the tool calls, in the chat and in the history pane), yellow (the frame around the spinner, as the output style), gray (the frame around a command's output), Clawd orange (the prompt history pane's frame too), fuchsia (the history message's frame under the pointer, as the ctx bar), near black (the history pane's background), gray (the buttons), muted dark red (the buttons row's frame), lighter red (that frame under the pointer); the welcome logo and the notice line as Claude Code colors them: Clawd orange on black eyes, bold white (`Claude Code`), dim gray (the version, the model, the folder, the notice), light Clawd orange (the status line panel's frame under the pointer) |
| `matrix` | the film's phosphor greens on black: bright green (ctx, Clawd, in the status line and in the welcome logo, the matrix rain, the branch, +added, the effort, the frame around your prompts, a running agent), mint (lmt, the frame around Claude's replies, waiting), lime (the Fable limit's brackets, the output style, monitors, a running tool), mid green (rst, run times, the frame around the spinner, the buttons row's frame under the pointer, the welcome logo's model line, the notice's slash command), dark green (pch, the frame around the status line and the history pane's), deeper green (the frame around the tool calls, the buttons row's frame), olive (sha, pending), muted green (punctuation, the buttons, the frame around a command's output, the welcome logo's version and folder, the notice's words), green-white (the model, the directory, the history message's frame under the pointer, `Claude Code` in the welcome logo), near black green (the history pane's background, Clawd's eyes in the welcome logo), red (-removed and the git flags, the one color that is not green), light green (the status line panel's frame under the pointer) |
| `cyberpunk` | Night City's HUD, neon red-pink on near black: neon red (Clawd, in the status line and in the welcome logo, the matrix rain, the branch, -removed, the effort, the frame around the status line, around your prompts and the history pane's, a running tool), hot pink (ctx, thinking, monitors, the history message's frame under the pointer), mauve (the context's size), cyan (lmt, the frame around Claude's replies, subagents, waiting, the notice's slash command), violet (the Fable limit's brackets), salmon red (rst, run times, agents, the welcome logo's model line, the buttons row's frame under the pointer), dark red (pch), deep crimson (the frame around the tool calls, the buttons row's frame), yellow (sha, the git flags, the output style, the frame around the spinner, pending), neon mint (+added, a running agent), dusty rose (punctuation, the buttons, the frame around a command's output, the welcome logo's version and folder, the notice's words), pink-white (the model, the directory, `Claude Code` in the welcome logo), near black red (the history pane's background, Clawd's eyes in the welcome logo), light neon pink (the status line panel's frame under the pointer) |
| `pink` | bright, cool pinks on a dark ground, leaning to blue, nothing warm: cool rose (Clawd, in the status line and in the welcome logo, the matrix rain, the effort, the frame around the status line, around your prompts and the history pane's), magenta (ctx, thinking, monitors, the history message's frame under the pointer), lavender (the context's size), lilac pink (the frame around Claude's replies, subagents, waiting, the notice's slash command), orchid pink (lmt, agents), violet (the Fable limit's brackets, the branch), light orchid (rst, run times), pale lilac (sha, the output style, the frame around the spinner, pending), bright pink (+added, a running agent), deep magenta (-removed, the git flags, a running tool), dusty mauve (pch), deep plum (the frame around the tool calls, the buttons row's frame), muted mauve (punctuation, the buttons, the frame around a command's output, the welcome logo's version and folder, the notice's words), lavender white (the model, the directory, `Claude Code` in the welcome logo), near black plum (the history pane's background, Clawd's eyes in the welcome logo), pale pink (the status line panel's frame under the pointer) |
| `2077` | Cyberpunk 2077's yellow label, the brand's yellow (toned down a little) on near black: Cyberpunk yellow (Clawd, in the status line and in the welcome logo, the matrix rain, ctx, the branch, the effort, the frame around the status line, around your prompts and the history pane's, agents, thinking), pale yellow (the model, the directory, `Claude Code` in the welcome logo), cream (the session), sand (the context's size, shells), gold (rst, run times, the welcome logo's model line), amber (the Fable limit's brackets, the output style, the frame around the spinner, waiting), dark ochre (pch), deep ochre (the frame around the tool calls), dark olive (the buttons row's frame; light yellow under the pointer), light sand (sha, pending), cyan (lmt, +added, the frame around Claude's replies, the history message's frame under the pointer, a running agent, subagents, the notice's slash command), red (-removed, the git flags, a running tool, monitors), khaki gray (punctuation, the buttons, the frame around a command's output, the welcome logo's version and folder, the notice's words), near black (the history pane's background, Clawd's eyes in the welcome logo), pale yellow (the status line panel's frame under the pointer) |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:view:theme matrix` | the status line and the agents line switch at once: `The status line now uses the matrix theme.` |
| `/daiver-prompt-view:view:theme` | shows the current one: `Status line theme: default (one of default, matrix, cyberpunk, pink, 2077)` |
| `/daiver-prompt-view:view:theme neon` | nothing changes: `Usage: /daiver-prompt-view:view:theme [default|matrix|cyberpunk|pink|2077]` |

## Options

Every option is in `/config`, or in `~/.claude/settings.json` under
`pluginConfigs["daiver-prompt-view@daiver-prompt-view"].options`. A change in
`/config` reloads the mod and applies at once.

| Option | `/config` label | Type | Default | Values | Command |
| --- | --- | --- | --- | --- | --- |
| `history` | Show the prompt history pane | boolean | `false` | `true`, `false` | `history:show` |
| `toasts` | Show the toasts | boolean | `false` | `true`, `false` | `toasts:show` |
| `historyMode` | Prompt history pane's messages | choice | `fullstory` | `fullstory`, `questions`, `answers` | `history:mode` |
| `historyView` | Prompt history pane's place | choice | `side` | `side`, `full` | `history:view` |
| `borders` | Show the frames | boolean | `true` | `true`, `false` | `chat:show-borders` |
| `chatBorders` | Show the chat's frames | boolean | `true` | `true`, `false` | `chat:show-chat-borders` |
| `statuslineBorders` | Show the status line's frame | boolean | `true` | `true`, `false` | `chat:show-statusline-borders` |
| `statuslineUsage` | Show the session's tokens and cost | boolean | `true` | `true`, `false` | `statusline:show-usage` |
| `statuslineWeekReset` | Show the weekly limit's reset date and time | boolean | `false` | `true`, `false` | `statusline:show-week-reset` |
| `statuslineCache` | Show the prompt cache's state | boolean | `true` | `true`, `false` | `statusline:show-cache` |
| `statuslineView` | Status line's usage bars | choice | `line-view` | `line-view`, `block-view` | `statusline:view` |
| `panel` | Show the status line as a panel above the prompt | boolean | `false` | `true`, `false` | `statusline:panel` |
| `buttons` | Show the buttons row | boolean | `true` | `true`, `false` | `chat:show-buttons` |
| `themeButtons` | Show the theme buttons | boolean | `false` | `true`, `false` | `chat:show-theme-buttons` |
| `borderStyle` | Frame style | choice | `dashed` | `dashed`, `line` | `chat:border-style` |
| `clodik` | Show Clawd | boolean | `true` | `true`, `false` | (none) |
| `clodikStyle` | Clawd's style | choice | `text` | `text`, `sprite` | `clodik:style` |
| `clodikAnimate` | Animate Clawd always | boolean | `false` | `true`, `false` | `clodik:animate` |
| `clodikAnimation` | Clawd's animation | choice | `matrix` | `random`, `jump`, `spin`, `sway`, `blink`, `cheer`, `wave`, `stretch`, `hop`, `tap`, `shiver`, `pixels`, `matrix` | `clodik:animation` |
| `theme` | Color theme | choice | `default` | `default`, `matrix`, `cyberpunk`, `pink`, `2077` | `view:theme` |
| `statuslinePadding` | Status line padding | number | `-1` | whole numbers from `-2` to `20` | (none) |
| `agentActivityLength` | Subagent's current work length | number | `40` | whole numbers from `0` to `200`; `0` hides it | (none) |

For example, in `~/.claude/settings.json`:

```json
"pluginConfigs": {
  "daiver-prompt-view@daiver-prompt-view": {
    "options": {
      "history":             false,
      "historyMode":         "fullstory",
      "historyView":         "side",
      "toasts":              false,
      "borders":             true,
      "chatBorders":         true,
      "statuslineBorders":   true,
      "statuslineUsage":     true,
      "statuslineWeekReset": false,
      "statuslineCache":     true,
      "statuslineView":      "line-view",
      "panel":               false,
      "buttons":             true,
      "themeButtons":        false,
      "borderStyle":         "dashed",
      "clodik":              true,
      "clodikStyle":         "text",
      "clodikAnimate":       false,
      "clodikAnimation":     "pixels",
      "theme":               "default",
      "statuslinePadding":   -1,
      "agentActivityLength": 40
    }
  }
}
```

### Subagent's current work

Each live subagent's row in the agents line ends with what it works on now,
its last tool call, in parentheses. `agentActivityLength` is the most
characters shown there, the name of the tool included; a longer one is cut,
its end marked with `…`. The row for a subagent running `git status`:

| `agentActivityLength` | The row |
| --- | --- |
| `40` (default) | `-> (haiku-4.5:low:none) Explore (time:12s) [Find the lock usages] (Bash(git status))` |
| `12` | `-> (haiku-4.5:low:none) Explore (time:12s) [Find the lock usages] (Bash(git st…)` |
| `0` | `-> (haiku-4.5:low:none) Explore (time:12s) [Find the lock usages]` |

### Prompt history pane

With `history` on, a pane at the right (above the prompt in a narrow terminal)
lists the session's story, newest first, each message on its own: the time
(`HH:MM:SS`, local) on top, the text under. What it lists is the `historyMode`
option (`/daiver-prompt-view:history:mode`):

| `historyMode` | The pane lists | Header |
| --- | --- | --- |
| `fullstory` (default) | your prompts and slash commands pushed to the right (8 columns in from the left) and Claude's answers pushed to the left (8 columns in from the right), by time, as in a chat | `History (n)` |
| `questions` | your prompts and slash commands alone, the pane's whole width | `Prompts (n)` |
| `answers` | Claude's answers alone, the pane's whole width | `Answers (n)` |

Where it opens is the `historyView` option (`/daiver-prompt-view:history:view`):
at the side, or over the whole window in the fullscreen terminal. The switch in
the pane's header, left of the `×`, moves it and saves the choice in the same
option (its key is `f` while the pane holds the focus):

| The switch reads | A press |
| --- | --- |
| `⤢ full` | opens the pane over the whole window and sets `historyView` to `full` |
| `⤡ side` | brings it back beside the chat and sets `historyView` to `side` |

Each message is framed in the color the transcript frames it with: a prompt in
the theme's `prompt` color (its whole text), a slash command in the `command`
color (`/name args`, its output's first 3 lines dim under it; a built-in
command, another plugin's or this mod's own, read on the session start from
the transcript file and joining as each one runs), Claude's text in the `reply` color
(its first 8 lines, `…` for the rest), a tool call in the `tool` color, one
line with the tool and its main argument (`Bash(ls -la)`, `Read(/src/a.ts)`).
In the fullscreen terminal each message carries a copy button, `⧉`, in its
frame's top right corner, as the transcript's boxes do; it copies the whole
message, never the pane's short form (`✓` for a moment after the click):

| Message | A click on `⧉` copies |
| --- | --- |
| Your prompt | the prompt as you typed it |
| A slash command | `/name args`, then a blank line and its whole output |
| Claude's text | the whole text, its markdown as written, not the first 8 lines |
| A Bash call | `$ <command>`, the whole command, then a blank line and its output, read from the session's transcript file |
| Any other tool call | the call (`Read(/a/b.ts)`), then a blank line and its whole result, from the transcript file; the call's one line when the file has no such call |

Answers are Claude's own on the main conversation (a subagent's are left out),
read on the session start from the session's transcript file and joining as
the session stores them. A click on a message (or Enter on it while the pane
has the keyboard) scrolls the transcript to it: a prompt's or a text's row, a
tool call's own row; under the pointer a message's frame turns the theme's `hover` color
(the ctx bar's fuchsia in `default`) and the other style (dashed, its dots, over
solid frames; solid over dashed ones), and turns back as the pointer leaves; the pane's body sits on the theme's
`paneBackground`, darker than the terminal's own (near black in `default`) (the row's id comes with the row as the session stores it, or from the
session's transcript file for prompts sent before the mod loaded); a prompt
or answer whose row cannot be found is noted in the debug log, nothing on screen. Slash commands are left out. On
the session start the list is read from Claude Code's own prompt log
(`~/.claude/history.jsonl`, this session's rows), so prompts sent before the mod
loaded are there too; from then on each prompt joins as it is sent. The list
lives in the session's state, so it survives a reload of the mod. The wheel
or the scroll keys move the list by messages while the header with the `×`
stays put (`↑3` after the count says how many newer messages are above); a
scrollbar at the list's right edge shows where it stands. A click on the
scrollbar moves the list there, the thumb centered on the row clicked: the top
for the newest messages, the bottom for the oldest, the middle for the middle
of the story; the row under the pointer is highlighted. `▲` over the
scrollbar and `▼` under it move the list a message at a time, newer and older;
each is dim once the list is at that end. While the list is empty the pane's body
is framed in the theme's `history` color (Clawd orange in `default`); with
messages inside, each has its own frame and the body none. The `×` in the top
right corner
(or `x` while the pane has the keyboard, or ctrl+x x) closes it and turns the
option off.

### `/daiver-prompt-view:history:show [on|off]`

Option `history` (Show the prompt history pane), default `false` (`off`).

| Value | Effect |
| --- | --- |
| `on` | the pane opens and stays open across sessions |
| `off` | the pane closes |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:history:show on` | `The prompt history pane is now shown.` |
| `/daiver-prompt-view:history:show off` | `The prompt history pane is now hidden.` |
| `/daiver-prompt-view:history:show` | toggles: `The prompt history pane is now shown.` when it was off, `The prompt history pane is now hidden.` when it was on |
| `/daiver-prompt-view:history:show maybe` | nothing changes: `Usage: /daiver-prompt-view:history:show [on|off]` |

### `/daiver-prompt-view:toasts:show [on|off]`

Option `toasts` (Show the toasts), default `false` (`off`).

| Value | Effect |
| --- | --- |
| `on` | `Task complete` and `/-Command complete` show as Claude Code's toasts |
| `off` | no toasts |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:toasts:show on` | `The toasts are now shown.` |
| `/daiver-prompt-view:toasts:show off` | `The toasts are now hidden.` |
| `/daiver-prompt-view:toasts:show` | toggles: `The toasts are now shown.` when they were off, `The toasts are now hidden.` when they were on |
| `/daiver-prompt-view:toasts:show maybe` | nothing changes: `Usage: /daiver-prompt-view:toasts:show [on\|off]` |

### `/daiver-prompt-view:history:mode [fullstory|questions|answers]`

Option `historyMode` (Prompt history pane's messages), default `fullstory`.
The pane draws again at once, scrolled back to the newest message.

| Value | Effect |
| --- | --- |
| `fullstory` | your prompts and commands at the right and Claude's answers and tool calls at the left, by time |
| `questions` | your prompts and commands alone, the pane's whole width |
| `answers` | Claude's answers and tool calls alone, the pane's whole width |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:history:mode questions` | `The history pane now lists your prompts and commands alone.` |
| `/daiver-prompt-view:history:mode answers` | `The history pane now lists Claude's answers alone.` |
| `/daiver-prompt-view:history:mode fullstory` | `The history pane now lists your prompts, your commands and Claude's answers.` |
| `/daiver-prompt-view:history:mode` | shows the current one: `The history pane lists: fullstory (one of fullstory, questions, answers)` |
| `/daiver-prompt-view:history:mode everything` | nothing changes: `Usage: /daiver-prompt-view:history:mode [fullstory\|questions\|answers]` |

### `/daiver-prompt-view:history:view [side|full]`

Option `historyView` (Prompt history pane's place), default `side`. An open pane
moves there at once; a closed one opens there next time.

| Value | Effect |
| --- | --- |
| `side` | the pane stands at the right, beside the chat (above the prompt in a narrow terminal) |
| `full` | the pane takes the whole window in the fullscreen terminal, and the keyboard with it: the arrows scroll the list, `x` closes the pane, `Esc` (or typing a prompt) brings it back to the side; a click on a message does too, then scrolls the chat to it. Outside fullscreen it is the tallest pane above the prompt |

Claude Code gives a pane the whole window only when you ask for it (this
command, `history:show`, the `history` button), so a pane that opens by itself
as a session starts stands at the side even with `full`.

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:history:view full` | `The history pane now opens in the whole window.` |
| `/daiver-prompt-view:history:view side` | `The history pane now opens beside the chat.` |
| `/daiver-prompt-view:history:view` | shows the current one: `The history pane opens: side (one of side, full)` |
| `/daiver-prompt-view:history:view left` | nothing changes: `Usage: /daiver-prompt-view:history:view [side\|full]` |

### `/daiver-prompt-view:chat:show-borders [on|off]`

Option `borders` (Show the frames), default `true` (`on`). It covers every
frame the mod draws in the transcript (your prompts, Claude's replies, tool
calls, the spinner, command output) and the frame around the status line; the
history pane's own frames stay. Under it, `chatBorders` and `statuslineBorders`
hide one half each:

| `borders` | `chatBorders` | `statuslineBorders` | Transcript frames | Status line frame |
| --- | --- | --- | --- | --- |
| `on` | `on` | `on` | drawn | drawn |
| `on` | `off` | `on` | hidden | drawn |
| `on` | `on` | `off` | drawn | hidden |
| `on` | `off` | `off` | hidden | hidden |
| `off` | any | any | hidden | hidden |

| Value | Effect |
| --- | --- |
| `on` | the frames are drawn |
| `off` | every framed row is drawn as Claude Code draws it, the status line bare (whatever `chatBorders` and `statuslineBorders` say) |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:chat:show-borders on` | `The frames are now shown.` |
| `/daiver-prompt-view:chat:show-borders off` | `The frames are now hidden.` |
| `/daiver-prompt-view:chat:show-borders` | toggles: `The frames are now hidden.` when they were on, `The frames are now shown.` when they were off |
| `/daiver-prompt-view:chat:show-borders maybe` | nothing changes: `Usage: /daiver-prompt-view:chat:show-borders [on|off]` |

### `/daiver-prompt-view:chat:show-chat-borders [on|off]`

Option `chatBorders` (Show the chat's frames), default `true` (`on`). It
covers the transcript's frames alone (your prompts, Claude's replies, tool
calls, the spinner, command output) and is separate from `borders`: they are
drawn while both are on, so `borders` off hides them whatever this one says,
and this one off hides them while the status line's frame stays.

| Value | Effect |
| --- | --- |
| `on` | the transcript's rows are framed (while `borders` is on too) |
| `off` | every framed row is drawn as Claude Code draws it, the status line's frame as `borders` and `statuslineBorders` say |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:chat:show-chat-borders on` | `The chat's frames are now shown.` |
| `/daiver-prompt-view:chat:show-chat-borders off` | `The chat's frames are now hidden.` |
| `/daiver-prompt-view:chat:show-chat-borders` | toggles: `The chat's frames are now hidden.` when they were on, `The chat's frames are now shown.` when they were off |
| `/daiver-prompt-view:chat:show-chat-borders maybe` | nothing changes: `Usage: /daiver-prompt-view:chat:show-chat-borders [on|off]` |

### `/daiver-prompt-view:chat:show-statusline-borders [on|off]`

Option `statuslineBorders` (Show the status line's frame), default `true`
(`on`). It covers the status line's frame alone and is separate from `borders`:
the frame is drawn while both are on, so `borders` off hides it whatever this
one says, and this one off hides it while the transcript's frames stay.

| Value | Effect |
| --- | --- |
| `on` | the status line is framed (while `borders` is on too) |
| `off` | the status line is bare, the transcript's frames as `borders` says |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:chat:show-statusline-borders on` | `The status line's frame is now shown.` |
| `/daiver-prompt-view:chat:show-statusline-borders off` | `The status line's frame is now hidden.` |
| `/daiver-prompt-view:chat:show-statusline-borders` | toggles: `The status line's frame is now hidden.` when it was on, `The status line's frame is now shown.` when it was off |
| `/daiver-prompt-view:chat:show-statusline-borders maybe` | nothing changes: `Usage: /daiver-prompt-view:chat:show-statusline-borders [on|off]` |

### `/daiver-prompt-view:chat:show-buttons [on|off]`

Option `buttons` (Show the buttons row), default `true` (`on`): the row above
the prompt with the `▣ borders`, `≡ history` and `▤ panel` switches, and the theme buttons
while `themeButtons` is on (see **Buttons**).

| Value | Effect |
| --- | --- |
| `on` | the row is drawn above the prompt |
| `off` | no row; the frames and the history pane stay as they are |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:chat:show-buttons on` | `The buttons row is now shown.` |
| `/daiver-prompt-view:chat:show-buttons off` | `The buttons row is now hidden.` |
| `/daiver-prompt-view:chat:show-buttons` | toggles: `The buttons row is now hidden.` when it was on, `The buttons row is now shown.` when it was off |
| `/daiver-prompt-view:chat:show-buttons maybe` | nothing changes: `Usage: /daiver-prompt-view:chat:show-buttons [on|off]` |

### `/daiver-prompt-view:chat:show-theme-buttons [on|off]`

Option `themeButtons` (Show the theme buttons), default `false` (`off`): a
button per color theme in a row of its own, the last one above the prompt
(`theme: default`, `theme: matrix`, ...), the current one marked `●`; a click switches the theme, as
`/daiver-prompt-view:view:theme` does. A theme added later gets its own button
by itself. Drawn only while the buttons row is (the `buttons` option).

| Value | Effect |
| --- | --- |
| `on` | the theme buttons are drawn in their own row at the bottom, under the switches (and under the panel and Clawd) |
| `off` | no theme row; the switches alone |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:chat:show-theme-buttons on` | `The theme buttons are now shown.` |
| `/daiver-prompt-view:chat:show-theme-buttons off` | `The theme buttons are now hidden.` |
| `/daiver-prompt-view:chat:show-theme-buttons` | toggles: `The theme buttons are now hidden.` when they were shown, `The theme buttons are now shown.` when they were hidden |
| `/daiver-prompt-view:chat:show-theme-buttons maybe` | nothing changes: `Usage: /daiver-prompt-view:chat:show-theme-buttons [on|off]` |

### `/daiver-prompt-view:mod:doctor`

No option and no value: it reports. An organization may seat a security plugin
above the user's plugins (`cc-plugin-sec-default`) that sends some events on
past this mod; the command says which parts of the mod that touches, one line
each, and which plugin does it, as Claude Code's notices in the session's
transcript name it (the mod cannot see the plugins above it otherwise):

| Line | What it says |
| --- | --- |
| `settings.read` | checked now: `answered by the mod` (the padding option applies), `passed on past the mod by a plugin above`, or by the plugin a notice names (the padding option cannot apply, the frame follows `settings.json`), or `refused` (auto memory is read from the settings files) |
| `prompt.section` | how many times it ran since the mod loaded; it runs with each turn, so `not seen yet` after a turn means a plugin above passes it by; `skipped: "<plugin>" runs first and sends it on past the mod` when a notice names the plugin: a session whose auto memory is blocked is not told apart then |
| `prompt.compose` | the same; it runs with each turn and gives a fork's line on the agents line the session's output style: skipped, a fork shows `default` |
| `classic.Stop` | the same; it runs as a turn ends and drops finished shells and monitors from the agents line |
| `padding` | the `statuslinePadding` option and the padding the status line is drawn with |
| `buttons row` | how many times the mod drew the buttons row since it loaded and how often it was in the band Claude Code stacks: `never asked of the mod` (a plugin above answers the band over it), `the band's list never reached the mod` or `left out of the band's list` (a plugin above takes the row away), or `off` when the `buttons` option is; then whether the band is open (and how many rows it may take) or collapsed (ctrl+x ctrl+a opens it) |
| `sprite` | `off` unless `clodikStyle` is `sprite`; then whether Clawd moves or rests, how long ago his timer last ticked, how many ticks, how many times the timer was started again after it stopped, and how many repaints were sent, taken, refused (the last reason), failed and are still waiting: a frozen sprite shows which of them stalls |
| `panel` | `off` unless `panel` is on; then how many status line outputs the mod took, how many times the panel was drawn, the timer's ticks, how many outputs it handed to the panel, the width the status line is drawn for (`not yet written` until the panel is first drawn), and the last failure: an empty panel shows which step stalls |
| `start` | `every feature started` when the session's start went through; otherwise the features whose start failed, each with its reason: the others start all the same |
| `auto memory` | `on`, `off` or `?`, and where it was read from: the merged settings, the settings files, `CLAUDE_CODE_DISABLE_AUTO_MEMORY`, `/pause-memory`, or nothing |
| `skipped by` | each plugin that sends the mod's hooks on past it, with those hooks, as Claude Code's notices say (it notices once a session for each hook); the mod cannot get past a plugin seated above it, whoever manages that plugin (an organization's admins for a managed one) can let the hooks through. `no plugin` when no notice came |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:mod:doctor` | the report, for example:<br>`daiver-prompt-view doctor`<br>`settings.read: answered by the mod (checked now): the padding option applies`<br>`prompt.section: ran 3 times; it tells a session whose auto memory is blocked`<br>`prompt.compose: ran 3 times; it gives a fork's line on the agents line the session's output style`<br>`classic.Stop: ran 3 times; it drops finished shells and monitors from the agents line`<br>`padding: statuslinePadding -1, drawn -1`<br>`buttons row: drawn 12 times, in the band's list 12 of 12 times; the band open, 20 rows`<br>`sprite: off (clodikStyle text)`<br>`panel: off`<br>`start: every feature started`<br>`auto memory: on, from the merged settings`<br>`skipped by: no plugin, as Claude Code's notices in this session's transcript say` |
| `/daiver-prompt-view:mod:doctor`, under a plugin that skips some hooks | for example:<br>`settings.read: passed on past the mod by "cc-plugin-sec-default" (checked now): the padding option cannot apply, the frame follows settings.json`<br>`prompt.section: skipped: "cc-plugin-sec-default" runs first and sends it on past the mod; it tells a session whose auto memory is blocked`<br>…<br>`skipped by: "cc-plugin-sec-default" (settings.read, prompt.section, classic.Stop, prompt.compose), as Claude Code's notices in this session's transcript say; the mod cannot get past a plugin seated above it, whoever manages that plugin (your organization's admins for a managed one) can let these hooks through` |
| `/daiver-prompt-view:mod:doctor now` | nothing is checked: `Usage: /daiver-prompt-view:mod:doctor` |

### `/daiver-prompt-view:statusline:show-usage [on|off]`

Option `statuslineUsage` (Show the session's tokens and cost), default `true`
(`on`). It covers the segment at the end of the status line's first line: the
input and output tokens of every request in the session, subagents included,
and the session's cost in dollars at API prices.

| Value | Effect |
| --- | --- |
| `on` | the first line ends with the segment: `Opus 5.5 -> [demo] (sid:419e75ee) <stime:1h23m> <automemory:on> <in:1.2M·out:85k·cost:$4.31>` |
| `off` | the first line ends where it did before: `Opus 5.5 -> [demo] (sid:419e75ee) <stime:1h23m> <automemory:on>`, and the session's transcripts are not read |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:statusline:show-usage on` | `The session's tokens and cost are now shown.` |
| `/daiver-prompt-view:statusline:show-usage off` | `The session's tokens and cost are now hidden.` |
| `/daiver-prompt-view:statusline:show-usage` | toggles: `The session's tokens and cost are now hidden.` when they were shown, `The session's tokens and cost are now shown.` when they were hidden |
| `/daiver-prompt-view:statusline:show-usage maybe` | nothing changes: `Usage: /daiver-prompt-view:statusline:show-usage [on\|off]` |

### `/daiver-prompt-view:statusline:show-week-reset [on|off]`

Option `statuslineWeekReset` (Show the weekly limit's reset date and time),
default `false` (`off`). It covers what follows the weekly limit's percentage in
`lmt`'s brackets: the local date and time the week resets, `dd-mm-yyyy HH:MM`,
and the same after the Fable limit's percentage when it is shown.

| Value | Effect |
| --- | --- |
| `on` | the brackets hold the percentage and the reset: `lmt ████░░░░░░ 43% (12% -> 25-11-2026 09:30) (fable:23% -> 27-11-2026 02:00)` |
| `off` | the brackets hold the percentage alone: `lmt ████░░░░░░ 43% (12%) (fable:23%)` |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:statusline:show-week-reset on` | `The weekly limit's reset date and time are now shown.` |
| `/daiver-prompt-view:statusline:show-week-reset off` | `The weekly limit's reset date and time are now hidden.` |
| `/daiver-prompt-view:statusline:show-week-reset` | toggles: `The weekly limit's reset date and time are now shown.` when they were hidden, `The weekly limit's reset date and time are now hidden.` when they were shown |
| `/daiver-prompt-view:statusline:show-week-reset maybe` | nothing changes: `Usage: /daiver-prompt-view:statusline:show-week-reset [on\|off]` |

### `/daiver-prompt-view:statusline:show-cache [on|off]`

Option `statuslineCache` (Show the prompt cache's state), default `true` (`on`).
It covers what follows `pch`'s percentage: whether the main conversation's
prompt cache is still alive. Each request renews it for its lifetime (5 minutes
or 1 hour); while it is warm the next request reads it cheaply, once it is cold
the whole context is written to it again.

| Value | Effect |
| --- | --- |
| `on` | the state follows the percentage: `pch ████████░░ 85% (warm:42m)`, `(warm:35s)` in the last minute, `(cold)` in orange once it has expired; nothing before the session's first response |
| `off` | the percentage alone: `pch ████████░░ 85%` |

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:statusline:show-cache on` | `The prompt cache's state is now shown.` |
| `/daiver-prompt-view:statusline:show-cache off` | `The prompt cache's state is now hidden.` |
| `/daiver-prompt-view:statusline:show-cache` | toggles: `The prompt cache's state is now hidden.` when it was shown, `The prompt cache's state is now shown.` when it was hidden |
| `/daiver-prompt-view:statusline:show-cache maybe` | nothing changes: `Usage: /daiver-prompt-view:statusline:show-cache [on\|off]` |

### `/daiver-prompt-view:statusline:view [line-view|block-view]`

Option `statuslineView` (Status line's usage bars), default `line-view`. It
sets how the status line draws the `ctx`, `lmt`, `rst` and `pch` bars.

| Value | Effect |
| --- | --- |
| `line-view` (default) | one line, `ctx \| lmt \| rst \| pch`, no rules; Clawd at the right edge with no block line beside him |
| `block-view` | two lines between two rules, `ctx \| lmt` then `pch \| rst`, the limits in one column; Clawd in a block of his own, a frame line beside him from the top border to the bottom one |

`line-view`:

```
╎⚙ main:idle │ agents:0 (sub:0 sh:0 mon:0) -> pending:0 …                                          ▝▜█████▛▘  ╎
╎ctx ███░░░░░░░ 37% (74k/200k) | lmt ████░░░░░░ 43% (12%) | rst ██████░░░░ 1h56m (at 23:26) | pch █████████░ 94%      ▘▘ ▝▝    ╎
```

`block-view`:

```
╎⚙ main:idle │ agents:0 (sub:0 sh:0 mon:0) -> pending:0 …          ╎   ▐▛███▜▌   ╎
╎╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ ╎  ▝▜█████▛▘  ╎
╎ctx ███░░░░░░░ 37% (74k/200k) | lmt ████░░░░░░ 43% (12%)           ╎    ▘▘ ▝▝    ╎
╎pch █████████░ 94%            | rst ██████░░░░ 1h56m (at 23:26)    ╎   2.1.303   ╎
╎╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ ╎             ╎
```

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:statusline:view line-view` | `The usage bars are now drawn as line-view.` |
| `/daiver-prompt-view:statusline:view block-view` | `The usage bars are now drawn as block-view.` |
| `/daiver-prompt-view:statusline:view` | shows the current one: `Usage bars: line-view (one of line-view, block-view)` |
| `/daiver-prompt-view:statusline:view grid` | nothing changes: `Usage: /daiver-prompt-view:statusline:view [line-view\|block-view]` |

### `/daiver-prompt-view:statusline:panel [on|off]`

Option `panel` (Show the status line as a panel above the prompt), default
`off`. It moves the whole status line above the prompt, under the buttons
row; the row's `▤ panel` switch (key `p`) does the same.

| Value | Effect |
| --- | --- |
| `off` (default) | the status line under the prompt, as it always was; the buttons row and a sprite Clawd above the prompt |
| `on` | one panel above the prompt, in the status line's frame: its lines (the same text, colors and view) and Clawd as a sprite at the right beside them, whatever `clodikStyle` says; the buttons row over the panel, in a frame of its own (the theme's buttons frame color), as wide as the panel; nothing under the prompt |

`on` (Clawd is always a sprite in the panel):

```
╭╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮
╎ [▣ borders: on] [≡ history: off] [▤ panel: on]                                     ╎
╰╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╯
╭╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮
╎ Opus 5.5 -> [demo] (sid:419e75ee) <stime:1h23m> <in:1.2M·out:85k·cost…             ╎
╎ ⚙ main:idle │ agents:0 (sub:0 sh:0 mon:0) -> pending:0 running:0 …       ▐▛███▜▌   ╎
╎ ctx ███░░░░░░░ 37% (74k/200k) | lmt ████░░░░░░ 43% | rst ██████░░░░ 1…  ▝▜█████▛▘  ╎
╎  (08d3788a) main [+#?] +12/-3 | ~/Projects/demo                           ▘▘ ▝▝    ╎
╰╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╯
> █
```

Every other option works in the panel as under the prompt: the views, the
themes, `statuslineUsage`, `buttons` (no buttons row when off), `borders` and
`statuslineBorders` (no panel frame when either is off; under the pointer the
panel's frame turns the theme's `frameHover` color, a little lighter, as the
buttons' frame does; `borders` off takes the
buttons' frame away too) and `borderStyle`. Clawd is
a sprite in the panel whatever `clodikStyle` says; the panel off, the option
holds again. The panel works on the terminal; the status line still comes from
the status line script, so the mod's `statusLine` must be set (see
[Show it in the status line](#show-it-in-the-status-line)). Like the buttons
row, the panel makes way for a survey, and Claude Code's `[-]` (ctrl+x ctrl+a)
collapses it. A status line an organization sets for everyone stays under the
prompt.

| Usage | Result |
| --- | --- |
| `/daiver-prompt-view:statusline:panel on` | `The status line is now a panel above the prompt.` |
| `/daiver-prompt-view:statusline:panel off` | `The status line is now under the prompt again.` |
| `/daiver-prompt-view:statusline:panel` | toggles: `The status line is now a panel above the prompt.` when it was under the prompt, `The status line is now under the prompt again.` when it was a panel |
| `/daiver-prompt-view:statusline:panel maybe` | nothing changes: `Usage: /daiver-prompt-view:statusline:panel [on\|off]` |

### `/daiver-prompt-view:chat:border-style [dashed|line]`

Option `borderStyle` (Frame style), default `dashed`. It sets how every frame
the mod draws looks: the transcript's (your prompts, Claude's replies, tool
calls, the spinner, command output), the history pane's and the status line's.
Whether a frame is drawn at all is still up to `borders`, `chatBorders` and
`statuslineBorders`.

| Value | What the frames look like |
| --- | --- |
| `dashed` (default) | a dashed line with open corners: `╌` across, `╎` down |
| `line` | a solid line with rounded corners: `─` across, `│` down, `╭╮╰╯` |

```
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌        ╭───────────────────╮
╎ fix the login bug ╎       │ fix the login bug │
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌        ╰───────────────────╯
       dashed                       line
```

| You type | What happens |
| --- | --- |
| `/daiver-prompt-view:chat:border-style line` | every frame is redrawn at once: `The frames are now line.` |
| `/daiver-prompt-view:chat:border-style dashed` | every frame is redrawn at once: `The frames are now dashed.` |
| `/daiver-prompt-view:chat:border-style` | shows the current one: `Frame style: dashed (one of dashed, line)` |
| `/daiver-prompt-view:chat:border-style wavy` | nothing changes: `Usage: /daiver-prompt-view:chat:border-style [dashed|line]` |

### Adding a theme

Every theme is written once, in `hooks/shared/themes.ts`: the hooks module draws
the agents line with it and writes the status line's colors to
`~/.claude/daiver-prompt-view/themes/<session_id>.sh` (and `theme.sh`) for the script. A new theme is an entry
in `THEMES` there, its name in the `theme` option's `options` in
`.claude-plugin/plugin.json`, and in `commands/view/theme.md`'s `argument-hint`.

The commands are the plugin's `commands/<feature>/<name>.md` files, which Claude
Code names `/daiver-prompt-view:<feature>:<name>`; the hooks module answers each
itself.

## Install

```
/plugin install daiver-prompt-view --marketplace 0exp/daiver-prompt-view
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in
every session).

## Show it in the status line

On every session start the mod copies its script (`statusline/daiver-prompt-view.sh`)
to `~/.claude/daiver-prompt-view/statusline.sh`, a path that stays the same across
plugin updates. Point `statusLine` in `~/.claude/settings.json` at it:

```json
"statusLine": {
  "type": "command",
  "command": "sh \"$HOME/.claude/daiver-prompt-view/statusline.sh\"",
  "refreshInterval": 1
}
```

The padding comes from the mod: Claude Code draws the status line 2 columns in
from each edge of the terminal and adds `statusLine.padding` to that, and while
`statusLine` runs this script the mod sets that padding to its
`statuslinePadding` option (`-1` by default), in the settings as Claude Code
merges them: nothing is written to `settings.json`, and a `padding` there is
overridden. The frame is built for the padding Claude Code really draws with,
read back from the merged settings every few seconds. Where a plugin seated
above this one (an organization's security plugin) passes the settings on past
the mod, the option cannot reach Claude Code: the status line keeps the
`statusLine.padding` of `settings.json` (`0` with none), the frame still fits
it, and the debug log says the option is not applied; set the same value in
`settings.json` to have it there. Another status line's `padding` is left as it is.

| `statuslinePadding` | Free columns on each side of the frame |
| --- | --- |
| `-1` (default) | 1 |
| `-2` | 0: from edge to edge |
| `0` | 2, Claude Code's own indent |
| `1` | 3 |

Requires `jq` and `git`; the branch glyph needs a Nerd Font. The script uses
macOS `stat -f`; elsewhere `stime` falls back to the session's duration.

What the mod keeps in `~/.claude/daiver-prompt-view/`: `statusline.sh`,
`configs/<session_id>` (the session's options) and `themes/<session_id>.sh` (its
theme's colors), which its status line reads, so an option changed in one session
never makes another's frames flicker; `config` and `theme.sh`, the same for a
status line with no session id; `agents/<session_id>`, `agents.idle` (the agents line of a session with no state yet),
and `automemory/<session_id>`.

## Develop

Development rules (docs for every option and command, typeahead for every
command's values, a `CHANGELOG.md` entry for every change) are in
`.claude/CLAUDE.md`. What changed in each version is in `CHANGELOG.md`.

```
hooks/register.ts          the hooks module: options, the one session.start, typeahead
hooks/features/            statusline, agents, clodik, welcome, notice, view: a file per feature
hooks/shared/              config, themes, commands, files, options
commands/<feature>/*.md    the slash commands
statusline/                the status line script (POSIX sh + jq + git)
tests/                     claude plugin test .
skills/daiver-prompt-view/ how Claude checks, changes, reloads and releases the mod
CHANGELOG.md               what changed in each version (Keep a Changelog)
```

```
claude --plugin-dir .          # run a session with the mod loaded from this folder
claude plugin validate .       # manifest, marketplace and hooks module
claude plugin test .           # the tests
```
