import { type ComponentProps, useEffect, useRef, useState } from "react"
import { PulsingBorder } from "@paper-design/shaders-react"

export function QuietButton(props: ComponentProps<"button">) {
  return <button type="button" {...props} />
}

export function ActionButton({ children, onClick, ...props }: ComponentProps<"button">) {
  const spin = useRef<Animation | null>(null)
  const [animate, setAnimate] = useState(false)
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: no-preference)")
    const update = () => setAnimate(motion.matches)
    update()
    motion.addEventListener("change", update)
    return () => motion.removeEventListener("change", update)
  }, [])
  return (
    <div className="action-button">
      <button
        {...props}
        onClick={(event) => {
          const border = event.currentTarget.nextElementSibling
          if (border) {
            spin.current?.cancel()
            spin.current = border.animate(
              [{ "--action-spin": "0deg" }, { "--action-spin": "360deg" }],
              { duration: 1100, easing: "linear" },
            )
          }
          onClick?.(event)
        }}
      >
        {children}
      </button>
      {animate && (
        <PulsingBorder
          aria-hidden="true"
          className="action-border"
          colors={["#976438", "#e6af7d", "#bd8754"]}
          colorBack="#00000000"
          scale={1}
          roundness={1}
          thickness={0.045}
          softness={0}
          intensity={0.3}
          bloom={0.025}
          smoke={0}
          spots={3}
          spotSize={1}
          pulse={0.12}
          speed={0}
          minPixelRatio={4}
          maxPixelCount={32000}
        />
      )}
    </div>
  )
}
