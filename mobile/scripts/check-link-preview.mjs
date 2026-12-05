// Self-check for the link preview parser: node --experimental-strip-types scripts/check-link-preview.mjs
import assert from 'node:assert/strict'
import { domainOf, parseLinkMeta } from '../src/lib/linkPreview.ts'

const html = `<html><head><title>Fallback</title>
<meta property="og:title" content="Apple &amp; Security">
<meta content='Short desc' name='description'>
<meta property="og:image" content="/img/card.png"></head></html>`
const p = parseLinkMeta(html, 'https://www.apple.com/security?x=1')
assert.equal(p.title, 'Apple & Security')
assert.equal(p.description, 'Short desc')
assert.equal(p.image, 'https://www.apple.com/img/card.png')
assert.equal(p.domain, 'apple.com')
assert.equal(parseLinkMeta('<title> Only  title </title>', 'https://a.dz').title, 'Only title')
assert.equal(parseLinkMeta('<meta property="og:image" content="http://x.dz/a.png">', 'https://a.dz').image, undefined)
assert.equal(parseLinkMeta('', 'https://a.dz').title, undefined)
assert.equal(domainOf('http://sub.example.com:8080/path'), 'sub.example.com:8080')
console.log('link preview parser ok')
