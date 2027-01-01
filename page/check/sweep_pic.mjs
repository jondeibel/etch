/** The picture a page carries, read from the file. */
import { readFileSync } from 'node:fs'
export function pic(f) { const t = readFileSync(f, 'utf8'), m = 'id="picture">', a = t.indexOf(m) + m.length; return JSON.parse(t.slice(a, t.indexOf('</script>', a))) }
