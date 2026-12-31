'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  areIncidentIdsAllDismissed,
  dismissIncidentIds,
} from '@/lib/instatus-banner-dismiss'
import {
  parseInstatusSummary,
  shouldShowInstatusBanner,
  type InstatusSummary,
} from '@/lib/instatus-summary'

const POLL_MS = 8 * 60 * 1000
const SUNSET_MESSAGE =
  '332 Members area app will be sunsetting in 2027, all user data will be removed effective February 1st, with logins being suspended 7 days prior to this. No action is required from users of the service unless you wish to export your data. If you wish to export your data please log into the application and download/save any data before January 24th 23:59:59. If you have any questions, please reach out to a 332 admin and cite this technical status update, we will export your data for you and provide a downloadable copy. THANK YOU FOR YOUR ATTENTION TO THIS MATTER.'
const SUNSET_SOURCE =
  'https://332.instatus.com/cmyaqy0gq01p31bqrb4mnw18h'

export function InstatusBanner() {
  const [summary, setSummary] = useState<InstatusSummary | null>(null)
  const [spacerHeight, setSpacerHeight] = useState(0)
  const barRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/status/summary', { credentials: 'same-origin' })
      if (!res.ok) {
        setSummary(null)
        return
      }
      const raw: unknown = await res.json()
      const parsed = parseInstatusSummary(raw)
      if (parsed && shouldShowInstatusBanner(parsed)) {
        const ids = parsed.activeIncidents.map((i) => i.id)
        if (areIncidentIdsAllDismissed(ids)) {
          setSummary(null)
        } else {
          setSummary(parsed)
        }
      } else {
        setSummary(null)
      }
    } catch {
      setSummary(null)
    }
  }, [])

  useEffect(() => {
    void load()
    const id = window.setInterval(() => void load(), POLL_MS)
    const onVis = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [load])

  useLayoutEffect(() => {
    const el = barRef.current
    if (!el) return
    const sync = () => setSpacerHeight(el.offsetHeight)
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => ro.disconnect()
  }, [summary])

  useLayoutEffect(() => {
    const h = spacerHeight > 0 ? spacerHeight : 52
    document.documentElement.style.setProperty('--instatus-banner-height', `${h}px`)
    return () => {
      document.documentElement.style.setProperty('--instatus-banner-height', '0px')
    }
  }, [summary, spacerHeight])

  const onDismiss = useCallback(() => {
    if (!summary) return
    dismissIncidentIds(summary.activeIncidents.map((i) => i.id))
    setSummary(null)
  }, [summary])

  const incidents = summary?.activeIncidents ?? []
  const first = incidents[0]
  const rest = incidents.length - 1
  const detailsHref =
    rest > 0 ? (summary?.page.url ?? '#') : (first?.url ?? '#')
  const detailsLabel = rest > 0 ? 'View status page' : 'Details'

  const issueText = incidents.map((i) => i.name).join(' · ')
  const ariaLabel = `Service alert: ${issueText}`
  const reserveHeight = spacerHeight > 0 ? spacerHeight : 52

  return (
    <>
      <div className="shrink-0" style={{ height: reserveHeight }} aria-hidden />
      <div
        ref={barRef}
        role="region"
        aria-label="Service status announcements"
        className="fixed inset-x-0 top-0 z-[100] w-full pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-md"
      >
        <div className="sunset-marquee overflow-hidden border-b border-amber-500/25 bg-gradient-to-r from-amber-950/90 via-amber-900/40 to-amber-950/90">
          <div className="sunset-marquee-track">
            {[false, true].map((isDuplicate) => (
              <div
                key={String(isDuplicate)}
                className="sunset-marquee-copy flex shrink-0 items-center gap-3 whitespace-nowrap px-4 py-2.5 text-sm"
                aria-hidden={isDuplicate}
              >
                <AlertTriangle
                  className="size-4 shrink-0 text-amber-400/95"
                  aria-hidden
                />
                <span className="shrink-0 font-semibold tracking-wide text-amber-50">
                  app.order332.com is Sunsetting in 2027
                </span>
                <span className="shrink-0 text-amber-200/50" aria-hidden>
                  ·
                </span>
                <p className="text-amber-100/90">{SUNSET_MESSAGE}</p>
                <span className="shrink-0 text-amber-200/50" aria-hidden>
                  ·
                </span>
                <a
                  href={SUNSET_SOURCE}
                  target="_blank"
                  rel="noopener noreferrer"
                  tabIndex={isDuplicate ? -1 : undefined}
                  className="shrink-0 text-amber-100 underline decoration-amber-300/60 underline-offset-2 hover:text-white"
                >
                  Source: Instatus update
                </a>
              </div>
            ))}
          </div>
        </div>
        {summary ? (
          <div
            role="status"
            aria-label={ariaLabel}
            className={cn(
              'w-full border-b border-amber-500/25',
              'bg-gradient-to-r from-amber-950/90 via-amber-900/40 to-amber-950/90',
              'px-4 pb-2.5 sm:px-6',
            )}
          >
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-2 gap-y-2 text-center sm:justify-between sm:text-left sm:gap-x-3">
              <div className="flex min-w-0 flex-1 items-center justify-center gap-2 sm:justify-start sm:gap-3">
                <AlertTriangle
                  className="size-4 shrink-0 self-center text-amber-400/95"
                  aria-hidden
                />
                <span className="shrink-0 text-sm font-medium tracking-wide text-amber-50/95">
                  Service alert
                </span>
                <span className="shrink-0 text-amber-200/50" aria-hidden>
                  ·
                </span>
                <p className="min-w-0 flex-1 text-sm leading-snug break-words text-amber-100/90">
                  {issueText}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={detailsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    'rounded-lg border border-amber-400/35 bg-amber-950/50 px-3 py-1.5',
                    'text-xs font-medium tracking-widest text-amber-100',
                    'transition-colors hover:border-amber-300/50 hover:bg-amber-900/60 hover:text-white',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400/80',
                  )}
                >
                  {detailsLabel}
                </a>
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Dismiss alert"
                  className={cn(
                    'flex size-9 items-center justify-center rounded-lg text-amber-200/90',
                    'transition-colors hover:bg-amber-950/80 hover:text-amber-50',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400/80',
                  )}
                >
                  <X className="size-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </>
  )
}
