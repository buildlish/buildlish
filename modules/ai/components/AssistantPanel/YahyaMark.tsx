/**
 * YahyaMark — the assistant's brand mark. A petal-flower that echoes
 * the Buildlish four-quadrant logo but tighter — six soft petals in
 * the Aurora hues that rotate around a hidden core. Used as the
 * model pill icon and as the avatar on Yahya's chat messages.
 */
import { AURORA_HUES } from './tokens'

export function YahyaMark({ size = 20 }: { size?: number }) {
  const hues = AURORA_HUES
  // Six petals arranged radially around the centre of the 100x100 viewBox.
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <g transform="translate(50 50)">
        {hues.map((hex, i) => {
          const angle = (i / hues.length) * 360
          return (
            <ellipse
              key={i}
              cx={0}
              cy={-26}
              rx={14}
              ry={22}
              fill={hex}
              transform={`rotate(${angle})`}
              opacity={0.9}
            />
          )
        })}
        <circle cx={0} cy={0} r={10} fill="white" />
      </g>
    </svg>
  )
}
