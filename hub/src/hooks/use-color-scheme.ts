import * as React from "react"

const query = "(prefers-color-scheme: dark)"

// The reviewer follows the system setting. The `dark` class drives the
// shadcn tokens, so it is kept in step with the media query here.
export function applyColorScheme() {
  const media = window.matchMedia(query)
  const sync = () => document.documentElement.classList.toggle("dark", media.matches)
  sync()
  media.addEventListener("change", sync)
}

export function useColorScheme(): "light" | "dark" {
  const [dark, setDark] = React.useState(() => window.matchMedia(query).matches)
  React.useEffect(() => {
    const media = window.matchMedia(query)
    const change = () => setDark(media.matches)
    media.addEventListener("change", change)
    return () => media.removeEventListener("change", change)
  }, [])
  return dark ? "dark" : "light"
}
