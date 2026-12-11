import { useEffect, useRef, useState } from 'react'

/** 观察容器和按钮宽度；页面隐藏的零宽度不覆盖最后一次有效结果。 */
export function useQueryLayout(estimatedActionWidth: number) {
  const containerRef = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(1024)
  const [actionWidth, setActionWidth] = useState(0)
  useEffect(() => {
    function measure() {
      const nextWidth = containerRef.current?.getBoundingClientRect().width ?? 0
      const nextActions = actionsRef.current?.getBoundingClientRect().width ?? 0
      if (nextWidth > 0) {
        setWidth(nextWidth)
      }
      if (nextActions > 0) {
        setActionWidth(nextActions)
      }
    }
    const observer = new ResizeObserver(measure)
    if (containerRef.current) {
      observer.observe(containerRef.current)
    }
    if (actionsRef.current) {
      observer.observe(actionsRef.current)
    }
    measure()
    return () => observer.disconnect()
  }, [])
  return {
    containerRef,
    actionsRef,
    width,
    actionWidth: Math.max(estimatedActionWidth, actionWidth),
  }
}
