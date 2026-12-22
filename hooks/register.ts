// daiver-prompt-view: the status line under the prompt (model, session, modes,
// agents, usage bars, git state, Clawd) as one mod, a file per feature
import type { Register } from 'claude-code'
import { choiceRows } from './shared/commands'
import { ANIMATIONS, BORDER_STYLES, CLODIK_STYLES, config, HISTORY_MODES, HISTORY_VIEWS, loadConfig, STATUSLINE_VIEWS } from './shared/config'
import { THEME_NAMES } from './shared/themes'
import { BORDER_STYLE, BORDERS, CHAT_BORDERS, registerChat, STATUSLINE_BORDERS } from './features/chat'
import { BUTTONS, registerButtons, THEME_BUTTONS } from './features/buttons'
import { forgetNotifiedTasks, registerAgents, startAgents } from './features/agents'
import { ANIMATE, ANIMATION, registerClodik, STYLE } from './features/clodik'
import { registerCommand } from './features/command'
import { registerDoctor } from './features/doctor'
import { collectCommand, collectPrompt, HISTORY, HISTORY_MODE, HISTORY_VIEW, registerHistory, startHistory } from './features/history'
import { registerNotice } from './features/notice'
import { registerPrompt } from './features/prompt'
import { registerReply } from './features/reply'
import { registerSpinner } from './features/spinner'
import { registerTool } from './features/tool'
import { commandToast, registerToasts, TOASTS } from './features/toasts'
import { registerStatusline, startStatusline, CACHE, USAGE, VIEW, WEEK_RESET } from './features/statusline'
import { registerView, THEME } from './features/view'
import { registerWelcome } from './features/welcome'
import { startFable } from './features/fable'
import { startSprite } from './features/sprite'
import { PANEL, registerPanel, startPanel } from './features/panel'
import { startFailures } from './shared/seen'

// one feature's start: a failure kept with its reason, the next feature started all the same
async function attempt(name: string, start: () => unknown) {
  try {
    await start()
  } catch (error) {
    startFailures.push(`${name} (${String((error as Error)?.message ?? error)})`)
  }
}

export const register: Register = (on, options) => {
  loadConfig(options)

  // one start for every feature: a module hooks session.start once. Each feature
  // starts on its own, so one that fails (a start heard before Claude Code has
  // bound the session refuses $.agent.list) leaves the others' timers running;
  // what failed is kept for /daiver-prompt-view:mod:doctor
  on('session.start', async ($, e, next) => {
    startFailures.length = 0
    await attempt('statusline', () => startStatusline($))
    await attempt('agents', () => startAgents($))
    await attempt('history', () => startHistory($))
    await attempt('fable', () => startFable($))
    await attempt('sprite', () => startSprite($))
    await attempt('panel', () => startPanel($))

    return next(e)
  }).catch(($, e, next) => next(e))

  // one prompt.submit for every feature: a module hooks it once without a matcher
  on('prompt.submit', async ($, e, next) => {
    forgetNotifiedTasks(e)
    await collectPrompt($, e)

    return next(e)
  }).catch(($, e, next) => next(e))

  // one command.run for every feature, first, so it wraps every command, this
  // mod's own included (they answer without next): once a command has run, the
  // toast and the history pane's row
  on('command.run', async ($, e, next) => {
    const result = await next(e)

    commandToast($, e)
    await collectCommand($, e, result)

    return result
  }).catch(($, e, next) => next(e))

  registerToasts(on)
  registerStatusline(on)
  registerDoctor(on)
  registerAgents(on)
  registerClodik(on)
  registerWelcome(on)
  registerNotice(on)
  registerPrompt(on)
  registerReply(on)
  registerTool(on)
  registerSpinner(on)
  registerCommand(on)
  registerHistory(on)
  registerChat(on)
  registerButtons(on)
  registerView(on)
  registerPanel(on)

  // the commands' values in the prompt box's typeahead
  on('prompt.autocomplete', ($, e, next) => {
    const rows = choiceRows(e, {
      [ANIMATE]: { values: ['on', 'off'], current: config.animate ? 'on' : 'off' },
      [ANIMATION]: { values: ANIMATIONS, current: config.animation },
      [STYLE]: { values: CLODIK_STYLES, current: config.clodikStyle },
      [THEME]: { values: THEME_NAMES, current: config.theme },
      [HISTORY]: { values: ['on', 'off'], current: config.history ? 'on' : 'off' },
      [HISTORY_MODE]: { values: HISTORY_MODES, current: config.historyMode },
      [HISTORY_VIEW]: { values: HISTORY_VIEWS, current: config.historyView },
      [TOASTS]: { values: ['on', 'off'], current: config.toasts ? 'on' : 'off' },
      [BORDERS]: { values: ['on', 'off'], current: config.borders ? 'on' : 'off' },
      [CHAT_BORDERS]: { values: ['on', 'off'], current: config.chatBorders ? 'on' : 'off' },
      [STATUSLINE_BORDERS]: { values: ['on', 'off'], current: config.statuslineBorders ? 'on' : 'off' },
      [BUTTONS]: { values: ['on', 'off'], current: config.buttons ? 'on' : 'off' },
      [THEME_BUTTONS]: { values: ['on', 'off'], current: config.themeButtons ? 'on' : 'off' },
      [BORDER_STYLE]: { values: BORDER_STYLES, current: config.borderStyle },
      [USAGE]: { values: ['on', 'off'], current: config.usage ? 'on' : 'off' },
      [WEEK_RESET]: { values: ['on', 'off'], current: config.weekReset ? 'on' : 'off' },
      [CACHE]: { values: ['on', 'off'], current: config.cache ? 'on' : 'off' },
      [VIEW]: { values: STATUSLINE_VIEWS, current: config.view },
      [PANEL]: { values: ['on', 'off'], current: config.panel ? 'on' : 'off' },
    })

    if (rows.length === 0) return next(e)

    return next(e).then(result => ({ suggestions: [...result.suggestions, ...rows] }))
  }).catch(($, e, next) => next(e))
}
