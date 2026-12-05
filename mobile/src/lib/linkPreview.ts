export interface LinkPreview {
  url: string
  domain: string
  title?: string
  description?: string
  image?: string
}

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }

function decode(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCharCode(Number.parseInt(n, 16)))
    .replace(/&(\w+);/g, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
}

export function domainOf(url: string): string {
  return url.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].replace(/^www\./i, '')
}

// RN's URL polyfill cannot resolve relative URLs, so do the common cases by hand
function resolve(href: string, base: string): string | undefined {
  if (/^https:\/\//i.test(href)) return href
  if (/^http:\/\//i.test(href)) return undefined // cleartext images are blocked on Android anyway
  const origin = base.match(/^https?:\/\/[^/?#]+/i)?.[0]
  if (!origin) return undefined
  if (href.startsWith('//')) return `https:${href}`
  if (href.startsWith('/')) return origin + href
  return `${origin}/${href}`
}

function meta(html: string, keys: string[]): string | undefined {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase()
    if (!key || !keys.includes(key)) continue
    const content = tag.match(/\bcontent\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/\bcontent\s*=\s*'([^']*)'/i)?.[1]
    if (content?.trim()) return decode(content)
  }
  return undefined
}

export function parseLinkMeta(html: string, url: string): LinkPreview {
  const title = meta(html, ['og:title', 'twitter:title']) ?? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '')
  const image = meta(html, ['og:image', 'og:image:url', 'twitter:image'])
  return {
    url,
    domain: domainOf(url),
    title: title || undefined,
    description: meta(html, ['og:description', 'twitter:description', 'description']),
    image: image ? resolve(image, url) : undefined,
  }
}

export async function fetchLinkPreview(url: string, timeoutMs = 6000): Promise<LinkPreview> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'text/html' } })
    if (!response.ok || !/html/i.test(response.headers.get('content-type') ?? '')) return { url, domain: domainOf(url) }
    // Meta tags live in <head>; cap the size so a huge page cannot stall the parser
    const html = (await response.text()).slice(0, 300_000)
    return parseLinkMeta(html, response.url || url)
  } finally {
    clearTimeout(timer)
  }
}
