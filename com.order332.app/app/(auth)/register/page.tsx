"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { isPWAContext } from "@/lib/pwa"
import { capture, identify } from "@/lib/analytics"
import { useAuthStore } from "@/lib/auth-store"
import { consumePostLoginRedirect } from "@/lib/qr-login-redirect"
import { Spinner } from "@/components/ui/spinner"
import Image from "next/image"

type Step = "invite" | "choose" | "passkey-pending" | "error"

function KeyIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.75 5.25a3 3 0 0 1 3 3m3 0a6 6 0 0 1-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 0 1 21.75 8.25Z"
      />
    </svg>
  )
}

export default function RegisterPage() {
  const router = useRouter()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [step, setStep] = useState<Step>("invite")
  const [inviteCode, setInviteCode] = useState("")
  const [registrationToken, setRegistrationToken] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  const handleClaimInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteCode.trim()) return
    setIsLoading(true)
    setErrorMsg("")

    try {
      const res = await fetch("/api/auth/invite/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: inviteCode.trim() }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        if (res.status >= 500) {
          setErrorMsg(
            data.error ??
              "Something went wrong on our side. Please try again in a moment."
          )
        } else {
          setErrorMsg(data.error ?? "Invalid invite code")
        }
        return
      }
      const { registrationToken: token } = (await res.json()) as {
        registrationToken: string
      }
      setRegistrationToken(token)
      capture("registration_invite_claimed")
      setStep("choose")
    } catch {
      setErrorMsg("Something went wrong. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handlePasskeyRegister = async () => {
    if (!window.PublicKeyCredential) {
      setErrorMsg("Passkeys are not supported on this device/browser.")
      return
    }
    setIsLoading(true)
    setErrorMsg("")

    try {
      // Step 1: Get registration options
      const startRes = await fetch("/api/auth/register/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationToken }),
      })
      if (!startRes.ok) {
        const data = (await startRes.json().catch(() => ({}))) as {
          error?: string
        }
        setErrorMsg(data.error ?? "Failed to start passkey registration")
        return
      }
      const { options } = (await startRes.json()) as { options: unknown }

      // Step 2: Create credential with browser
      const { startRegistration } = await import("@simplewebauthn/browser")
      const credential = await startRegistration({
        optionsJSON: options as Parameters<
          typeof startRegistration
        >[0]["optionsJSON"],
      })

      // Step 3: Verify with server
      const finishRes = await fetch("/api/auth/register/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationToken,
          credential,
          isPwa: isPWAContext(),
          credentialName: "My Passkey",
        }),
        credentials: "include",
      })
      if (!finishRes.ok) {
        const data = (await finishRes.json().catch(() => ({}))) as {
          error?: string
        }
        setErrorMsg(data.error ?? "Passkey registration failed")
        return
      }
      const { accessToken } = (await finishRes.json()) as {
        accessToken: string
      }
      const [, b64] = accessToken.split(".")
      const payload = JSON.parse(
        atob(b64.replace(/-/g, "+").replace(/_/g, "/"))
      ) as {
        sub: string
        permissions: string
        isPwa: boolean
      }
      setAuth(accessToken, {
        id: payload.sub,
        permissions: payload.permissions,
        isPwa: payload.isPwa,
      })
      identify(payload.sub, { is_pwa: payload.isPwa })
      capture("registration_completed", {
        method: "passkey",
        is_pwa: payload.isPwa,
      })
      router.replace(consumePostLoginRedirect())
    } catch (err) {
      if (err instanceof Error && err.name === "NotAllowedError") {
        setErrorMsg("Passkey setup was cancelled.")
      } else {
        setErrorMsg("Passkey registration failed. Please try again.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="page-root relative flex min-h-screen items-center justify-center px-4">
      <div
        className="dot-pattern pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 overflow-clip"
        aria-hidden="true"
        style={{ contain: "layout style paint" }}
      >
        <div
          className="absolute top-[20%] left-[15%] h-[500px] w-[500px] rounded-full"
          style={{
            background:
              "radial-gradient(circle, oklch(0.9 0 0 / 5%), transparent 65%)",
            filter: "blur(80px)",
            animation: "float-orb-1 28s ease-in-out infinite",
          }}
        />
        <div
          className="absolute top-[40%] right-[10%] h-[400px] w-[400px] rounded-full"
          style={{
            background:
              "radial-gradient(circle, oklch(0.8 0 0 / 4%), transparent 65%)",
            filter: "blur(60px)",
            animation: "float-orb-2 34s ease-in-out infinite",
          }}
        />
        <div
          className="absolute bottom-[15%] left-[30%] h-[350px] w-[350px] rounded-full"
          style={{
            background:
              "radial-gradient(circle, oklch(0.85 0 0 / 4%), transparent 65%)",
            filter: "blur(70px)",
            animation: "float-orb-3 24s ease-in-out infinite",
          }}
        />
      </div>

      <div className="glass-card relative z-10 w-full max-w-sm rounded-3xl px-8 py-10">
        <div className="mb-8 flex flex-col items-center gap-4">
          <Image
            src="/icons/polygon.svg"
            alt="332"
            width={56}
            height={56}
            priority
          />
          <div className="flex flex-col items-center gap-1">
            <h1 className="text-2xl tracking-widest text-foreground">
              Members area<span className="blink-cursor">_</span>
            </h1>
            <p className="text-xs tracking-wider text-muted-foreground">
              {step === "invite"
                ? "Enter your invite code"
                : "Set up your login method"}
            </p>
          </div>
        </div>

        {step === "invite" && (
          <form onSubmit={handleClaimInvite} className="flex flex-col gap-3">
            <input
              data-slot="input"
              type="text"
              placeholder="Invite code"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              className="w-full rounded-lg px-3 py-2 tracking-wider text-foreground placeholder:text-muted-foreground"
              style={{ minHeight: '44px', fontSize: '1rem' }}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={isLoading}
            />
            {errorMsg && (
              <p
                className="text-xs tracking-wider"
                style={{ color: "oklch(0.7 0.19 22)" }}
              >
                {errorMsg}
              </p>
            )}
            <button
              type="submit"
              disabled={isLoading || !inviteCode.trim()}
              className="glass-button glass-button-default flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm tracking-widest disabled:opacity-50"
            >
              {isLoading ? <Spinner size="sm" /> : null}
              Continue
            </button>
          </form>
        )}

        {step === "choose" && (
          <div className="flex flex-col gap-3">
            <p className="mb-2 text-center text-xs tracking-widest text-muted-foreground">
              Choose a login method
            </p>

            <button
              onClick={handlePasskeyRegister}
              disabled={isLoading}
              className="glass-button glass-button-glass flex items-center gap-3 rounded-xl px-6 py-3.5 text-sm tracking-wider disabled:opacity-50"
            >
              <KeyIcon />
              <span className="flex-1 text-left">Set up Passkey</span>
              <span className="text-xs text-muted-foreground/60">
                Recommended
              </span>
            </button>

            {errorMsg && (
              <p
                className="text-center text-xs tracking-wider"
                style={{ color: "oklch(0.7 0.19 22)" }}
              >
                {errorMsg}
              </p>
            )}

            {isLoading && (
              <div className="flex justify-center py-2">
                <Spinner size="sm" />
              </div>
            )}
          </div>
        )}

        <div className="mt-6 border-t border-white/5 pt-4 text-center">
          <button
            onClick={() => router.push("/login")}
            className="text-xs tracking-wider text-muted-foreground transition-colors hover:text-foreground"
          >
            Have an account? Sign in
          </button>
        </div>
      </div>
    </section>
  )
}
