export const UndoIcon = ({ flip }: { flip?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
    <path d="M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-2" />
  </svg>
)
