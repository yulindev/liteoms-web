import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import debounce from 'lodash-es/debounce'
import { listWarehouses } from '../api/warehouse-api'
import type { Warehouse } from '../api/warehouse-api'

/** 仓库选择器管理远程防抖、分页和响应序号；隐藏时取消全部读取。 */
export function useWarehouseOptions(open: boolean) {
  const [items, setItems] = useState<Warehouse[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const sequence = useRef(0)
  const controller = useRef<AbortController | undefined>(undefined)
  const keyword = useRef('')
  const page = useRef(0)
  const hasMore = useRef(true)
  const busy = useRef(false)
  const waiting = useRef(false)
  const opened = useRef(false)
  const load = useCallback(async (next: number) => {
    if (!opened.current || busy.current || (next > 1 && !hasMore.current)) {
      return
    }
    const ticket = ++sequence.current
    const request = new AbortController()
    controller.current = request
    busy.current = true
    setLoading(true)
    setError(false)
    try {
      const result = await listWarehouses(
        { page: next, pageSize: 20, keyword: keyword.current },
        request.signal,
        true,
      )
      if (ticket !== sequence.current || request.signal.aborted) {
        return
      }
      setItems((previous) => [
        ...new Map(
          (next === 1 ? result.items : [...previous, ...result.items]).map((row) => [row.id, row]),
        ).values(),
      ])
      page.current = next
      hasMore.current = next * 20 < result.total && result.items.length > 0
    } catch {
      if (ticket === sequence.current && !request.signal.aborted) {
        setError(true)
      }
    } finally {
      if (ticket === sequence.current) {
        busy.current = false
        setLoading(false)
      }
    }
  }, [])
  const delayed = useMemo(
    () =>
      debounce(() => {
        waiting.current = false
        void load(1)
      }, 300),
    [load],
  )
  const search = useCallback(
    (value: string) => {
      controller.current?.abort()
      sequence.current++
      busy.current = false
      waiting.current = true
      keyword.current = value.trim()
      page.current = 0
      hasMore.current = true
      setItems([])
      setError(false)
      setLoading(true)
      delayed()
    },
    [delayed],
  )
  const cancel = useCallback(() => {
    delayed.cancel()
    controller.current?.abort()
    sequence.current += 1
    busy.current = false
    waiting.current = false
    opened.current = false
  }, [delayed])
  useEffect(() => {
    opened.current = open
    waiting.current = false
    if (open) {
      setItems([])
      setError(false)
      keyword.current = ''
      page.current = 0
      hasMore.current = true
      void load(1)
    } else {
      setLoading(false)
    }
    return cancel
  }, [open, cancel, load])
  return {
    items,
    loading,
    error,
    search,
    more: () => {
      if (!error && !waiting.current) {
        void load(page.current + 1)
      }
    },
    retry: () => void load(page.current === 0 ? 1 : page.current + 1),
  }
}
