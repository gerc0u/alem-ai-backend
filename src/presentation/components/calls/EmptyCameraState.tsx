interface EmptyCameraStateProps {
  initials: string
  accentColor: string
  size?: 'compact' | 'regular'
  label?: string
}

export default function EmptyCameraState({
  initials,
  size = 'regular',
}: EmptyCameraStateProps) {
  const compact = size === 'compact'

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#202124',
      }}
    >
      <div
        style={{
          width: compact ? 56 : 96,
          height: compact ? 56 : 96,
          borderRadius: '50%',
          background: '#3C4043',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#E8EAED',
          fontSize: compact ? 20 : 36,
          fontWeight: 500,
          letterSpacing: '0.02em',
          userSelect: 'none',
          flexShrink: 0,
        }}
      >
        {initials}
      </div>
    </div>
  )
}
