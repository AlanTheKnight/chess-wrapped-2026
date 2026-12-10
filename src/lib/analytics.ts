// Google Analytics 4 (free). Off unless a measurement ID is provided at build time via
// VITE_GA_MEASUREMENT_ID, and only in production builds. Honors "Do Not Track". Events never carry usernames.

declare global {
  interface Window {
    dataLayer: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

const ID = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined

export function initAnalytics() {
  if (!ID || !import.meta.env.PROD || navigator.doNotTrack === '1') return
  window.dataLayer = window.dataLayer || []
  // gtag.js expects the `arguments` object itself on the dataLayer, not an array.
  window.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments)
  }
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`
  document.head.appendChild(script)
  window.gtag('js', new Date())
  window.gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false })
}

/** Records a named event. A no-op when analytics is off. */
export function track(name: string, params?: Record<string, string | number | boolean>) {
  window.gtag?.('event', name, params)
}
