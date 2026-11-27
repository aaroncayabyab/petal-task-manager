/** Five-petal flower in the theme accent. */
export function PetalMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <g fill="var(--accent)" stroke="var(--accent-deep)" strokeWidth="1.1">
        {[0, 72, 144, 216, 288].map((r) => (
          <ellipse
            key={r}
            cx="12"
            cy="6.6"
            rx="3.7"
            ry="5"
            transform={`rotate(${r} 12 12)`}
          />
        ))}
      </g>
      <circle
        cx="12"
        cy="12"
        r="2.6"
        fill="#ffe7a8"
        stroke="var(--accent-deep)"
        strokeWidth="1"
      />
    </svg>
  )
}
