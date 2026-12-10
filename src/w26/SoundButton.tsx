const ON = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2.6 9.3h3.7l5.5-4.8v15l-5.5-4.8H2.6z" />
    <path d="M15.4 8.4a5 5 0 0 1 0 7.200M18.200 5.200a9.400 9.400 0 0 1 0 13.600" />
  </svg>
)
const OFF = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2.6 9.3h3.7l5.5-4.8v15l-5.5-4.8H2.6z" />
    <path d="M16 9.500l5.500 5M21.500 9.500l-5.500 5" />
  </svg>
)

/** Round mute / unmute button for the top bar. */
export function SoundButton({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button
      className="iconbtn"
      onClick={onToggle}
      aria-pressed={muted}
      aria-label={muted ? 'Unmute music' : 'Mute music'}
    >
      {muted ? OFF : ON}
    </button>
  )
}
