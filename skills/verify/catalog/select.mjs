import { catalog, families, familyOf } from './resolve.mjs'
const [host, tier, effort, flag] = process.argv.slice(2)
const id = catalog(host)(tier, effort, flag === '--vision')
if (!id || (tier !== 'max' && families[familyOf(id)]?.tier === 'max')) throw Error('No compatible model for ' + [host,tier,effort].join('/'))
console.log(id)
