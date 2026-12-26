// Hand-drawn chalk strokes: / then X then circled X.
const SLASH = 'M21 81C36 68 55 45 80 18'
const BACKSLASH = 'M22 20C38 34 62 64 79 81'
const RING =
  'M58 9C31 3 8 22 8 50C8 76 27 93 52 92C77 91 93 74 92 49C91 25 73 8 48 9C43 9 39 10 34 12'

function Stroke({ d }: { d: string }) {
  return (
    <g>
      <path d={d} pathLength={1} className="chalk" />
      <path d={d} pathLength={1} className="chalk dust" transform="translate(1.8 -1.4)" />
    </g>
  )
}

export function Marks({ count }: { count: number }) {
  return (
    <svg className="marks" viewBox="0 0 100 100" aria-hidden="true">
      <g className={count === 3 ? 'cross inside' : 'cross'}>
        {count >= 1 && <Stroke d={SLASH} />}
        {count >= 2 && <Stroke d={BACKSLASH} />}
      </g>
      {count >= 3 && <Stroke d={RING} />}
    </svg>
  )
}
