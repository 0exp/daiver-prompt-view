import type { ConfigRow, ConfigValue, EngineInterface } from 'claude-code'

// whether a /config row is this plugin's: its provider goes by the plugin's
// name, alone or with the marketplace it came from (`name@marketplace`)
const isOwn = (row: ConfigRow, name: string) => row.provider.plugin === name || row.provider.plugin.startsWith(`${name}@`)

// this plugin's options as /config holds them now, by userConfig key: what
// any session saved last; none when another plugin filters the list
export async function savedOptions($: EngineInterface) {
  const rows = (await $.config.list()).filter(one => isOwn(one, $.plugin.name))

  return Object.fromEntries(rows.map(one => [one.key.split('.').at(-1)!, one.value as unknown]))
}

// sets this plugin's /config row of the userConfig field; the reason when it
// was refused. With no row to set (another plugin filters the list, the
// option is not in this build's /config) the change holds for the session
// alone, and the debug log says so (the mod raises no toasts)
export async function setOption($: EngineInterface, field: string, value: ConfigValue) {
  const row = (await $.config.list()).find(one => isOwn(one, $.plugin.name) && one.key.endsWith(`.${field}`))

  if (row === undefined) {
    $.ui.log(`the ${field} option has no /config row to save to; the change holds for this session`, { to: 'debug' })
    return undefined
  }

  return (await $.config.set({ key: row.key, value })).deny
}
