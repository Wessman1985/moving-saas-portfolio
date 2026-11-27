"use client"

import { createAuthClient } from "better-auth/react"
import { useState, type FormEvent } from "react"
import styles from "../jobs/new/quote.module.css"

const auth = createAuthClient()

export function LoginForm() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError("")
    try {
      const result = await auth.signIn.email({
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      })
      if (result.error) {
        setError(
          "Inloggningen misslyckades. Kontrollera e-postadress och lösenord.",
        )
      } else {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- Full page reload to refresh authentication state.
        window.location.assign("/admin")
      }
    } catch {
      setError("Inloggningen misslyckades. Försök igen.")
    } finally {
      setPending(false)
    }
  }

  return (
    <form method="post" onSubmit={signIn} className={styles.form}>
      <fieldset disabled={pending}>
        <legend>Inloggningsuppgifter</legend>
        <label>
          E-post
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Lösenord
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <button type="submit">{pending ? "Loggar in…" : "Logga in"}</button>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </fieldset>
    </form>
  )
}

export function SignOut() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  async function signOut() {
    setPending(true)
    setError(false)
    try {
      const result = await auth.signOut()
      if (result.error) {
        setError(true)
      } else {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- Full page reload to discard cached authenticated UI.
        window.location.assign("/login")
      }
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button type="button" onClick={signOut} disabled={pending}>
        Logga ut
      </button>
      {error && <span role="alert">Utloggningen misslyckades.</span>}
    </>
  )
}
