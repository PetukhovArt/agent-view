import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import families from './families.json' with { type: 'json' }

export { families }
export const familyOf = id => id.toLowerCase().split(/[^a-z0-9]+/).find(key => Object.hasOwn(families, key))

function discover(host) {
  const options = { encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024, timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'] }
  if (host === 'codex') {
    const models = JSON.parse(process.platform === 'win32' ? execFileSync('cmd.exe', ['/d','/c','codex debug models'], options) : execFileSync('codex', ['debug','models'], options)).models
    return models.filter(m => m.visibility === 'list').map(m => ({
      id: m.slug, efforts: m.supported_reasoning_levels?.map(level => level.effort),
      vision: m.input_modalities?.includes('image')
    }))
  }
  if (host === 'agy') {
    return execFileSync('agy', ['models'], options).split(/\r?\n/).flatMap(line => {
      const id = line.trim().split(/\s+/)[0]
      return /^gemini-[\d.]+-[a-z]+-(low|medium|high|xhigh)$/.test(id) ? [{ id }] : []
    })
  }
}

export function catalog(host, inventory, overrides) {
  if (inventory === undefined) {
    try { inventory = discover(host) } catch {
      process.stderr.write('Model discovery unavailable for ' + host + ', using the bundled snapshot.\n')
    }
  }
  if (overrides === undefined) {
    const path = process.env.MODEL_CATALOG_CONFIG || join(homedir(), '.config', 'model-catalog', 'overrides.json')
    overrides = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')).overrides?.[host] ?? {} : {}
  }
  function select(tier, effort, vision = false) {
    const choice = overrides[tier]
    const key = choice ? familyOf(choice) : Object.keys(families).find(k => families[k].host === host && families[k].tier === tier)
    if (!key && !choice) return
    const family = families[key]
    const pin = choice && choice !== key ? choice : undefined
    const fallback = pin || family.id + (family.host === 'agy' ? '-' + effort : '')
    const candidates = inventory ?? [{ id: fallback }]
    const matches = candidates.filter(m => {
      if (pin ? m.id !== pin : familyOf(m.id) !== key || /preview|beta|legacy|experimental|orchestrator|canary/i.test(m.id)) return false
      if (host === 'agy' && !m.id.endsWith('-' + effort)) return false
      return (!vision || (m.vision ?? family?.vision)) && (!m.efforts || m.efforts.includes(effort))
    })
    return matches.sort((a,b) => b.id.localeCompare(a.id, 'en', {numeric:true}))[0]?.id
  }
  return select
}
