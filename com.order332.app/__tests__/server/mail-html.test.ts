import { describe, expect, it } from 'vitest'
import { sanitizeMailHtml } from '@/server/lib/mail-html'

describe('sanitizeMailHtml', () => {
  it('removes executable content and unsafe attributes', () => {
    const sanitized = sanitizeMailHtml(
      '<p onclick="alert(1)">Hello<script>alert(1)</script></p><iframe src="https://example.com"></iframe>'
    )

    expect(sanitized).toBe('<p>Hello</p>')
  })

  it('returns null for empty or fully removed content', () => {
    expect(sanitizeMailHtml(null)).toBeNull()
    expect(sanitizeMailHtml('<script>alert(1)</script>')).toBeNull()
  })
})
