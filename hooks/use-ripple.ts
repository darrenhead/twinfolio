"use client"

import { useCallback } from "react"

/**
 * Material-style ripple on pointerdown. Returns a handler you spread onto the
 * element you want rippled. Spawns a `<span>` positioned at the click point,
 * lets CSS animate scale + opacity, then removes it on animationend.
 *
 * Two implementation choices that matter:
 *
 * 1. **PREPEND, not append.** The shadcn sidebar menu button uses
 *    `[&>span:last-child]:truncate` to truncate the label. If we appended the
 *    ripple span, the label would lose its `:last-child` match, drop
 *    `white-space: nowrap`, and the flex row would visibly relayout for the
 *    ~500ms the ripple is in the DOM. Prepending keeps the label as
 *    `:last-child`. Paint order is unaffected — absolutely-positioned
 *    children paint on top of in-flow siblings regardless of DOM order.
 *
 * 2. **Inline `position: absolute` (and the other layout props).** Belt-and-
 *    suspenders against any race where the `.ripple-effect` class rule
 *    hasn't been applied yet (HMR, hydration). If the element ever fell back
 *    to `position: static`, its inline `width`/`height` would push the
 *    parent's flex layout. Inline styles win the cascade, so this can't
 *    happen.
 *
 * The host element MUST have `position: relative` and `overflow: hidden` —
 * relative so the ripple positions against the host, hidden so the expanding
 * circle is clipped to the host's rounded shape.
 */
export function useRipple() {
  return useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    const host = event.currentTarget
    const rect = host.getBoundingClientRect()
    const size = Math.max(rect.width, rect.height) * 1.6
    const x = event.clientX - rect.left - size / 2
    const y = event.clientY - rect.top - size / 2

    const ripple = document.createElement("span")
    ripple.className = "ripple-effect"
    // Inline-style the layout-affecting props. The visual props (background,
    // opacity, transform animation) come from the .ripple-effect class.
    ripple.style.position = "absolute"
    ripple.style.display = "block"
    ripple.style.pointerEvents = "none"
    ripple.style.left = `${x}px`
    ripple.style.top = `${y}px`
    ripple.style.width = `${size}px`
    ripple.style.height = `${size}px`
    host.insertBefore(ripple, host.firstChild)

    const cleanup = () => ripple.remove()
    ripple.addEventListener("animationend", cleanup, { once: true })
    window.setTimeout(cleanup, 700)
  }, [])
}
