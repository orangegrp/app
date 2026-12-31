// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { LoginCard } from '../components/auth/LoginCard'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => ({
    get: vi.fn(() => null),
    toString: () => '',
  }),
}))

vi.mock('next/image', () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => {
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...props} />
  },
}))

vi.mock('@/lib/pwa', () => ({ isPWAContext: () => false }))
vi.mock('../lib/pwa', () => ({ isPWAContext: () => false }))

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

vi.mock('@/lib/analytics', () => ({
  capture: vi.fn(),
  captureException: vi.fn(),
  identify: vi.fn(),
}))

describe('LoginCard', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      writable: true,
      value: { href: '' },
    })
  })

  it('renders without crashing', () => {
    render(<LoginCard />)
    expect(screen.getByText('Members area')).toBeTruthy()
  })

  it('renders the passkey tab as default active', () => {
    render(<LoginCard />)
    expect(screen.getByRole('button', { name: /sign in with passkey/i })).toBeTruthy()
  })

  it('does not offer Discord or magic link sign-in', () => {
    render(<LoginCard />)
    expect(screen.queryByRole('button', { name: /discord/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /magic link/i })).toBeNull()
  })

  it('shows register link at the bottom', () => {
    render(<LoginCard />)
    expect(screen.getByText(/new user/i)).toBeTruthy()
  })
})
