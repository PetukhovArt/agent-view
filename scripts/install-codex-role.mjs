#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const source = readFileSync(new URL('../agents/act-decider.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const [, metadata, instructions] = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]+)$/)
const [, description] = metadata.match(/^description: (.+)$/m)
const role = [
  'name = "act-decider"',
  'description = ' + JSON.stringify(description),
  'developer_instructions = ' + JSON.stringify(instructions.trim()),
  '',
].join('\n')

const dir = join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'agents')
const path = join(dir, 'act-decider.toml')
mkdirSync(dir, { recursive: true })
try {
  writeFileSync(path, role, { flag: 'wx' })
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  if (readFileSync(path, 'utf8') !== role) {
    console.error(`Existing role left unchanged. Move it aside before reinstalling: ${path}`)
    process.exit(1)
  }
}
console.log(`Codex role installed: ${path}`)
