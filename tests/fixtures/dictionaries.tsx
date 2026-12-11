import { useState } from 'react'
import type { ReactNode } from 'react'

import { DictionaryContext } from '../../src/shared/dictionaries/use-dictionary'
import { DictionaryStore } from '../../src/shared/dictionaries/store'
import { saveDictionaryCache } from '../../src/shared/dictionaries/storage'
import type { DictionarySnapshot } from '../../src/shared/dictionaries/types'

/** 显式测试快照，不向业务代码注入演示兜底选项。 */
export const DICTIONARY_SNAPSHOT: DictionarySnapshot = {
  dataset_id: 'test-dataset',
  revision: '1',
  types: [
    {
      code: 'order_cancel_reason',
      name: '订单取消原因',
      items: [{ code: 'other', label: '其他取消原因', description: '', sort_order: 10 }],
    },
    {
      code: 'inventory_adjustment_reason',
      name: '库存调整原因',
      items: [{ code: 'other', label: '其他盘点原因', description: '', sort_order: 10 }],
    },
  ],
}
export function DictionaryFixture({ children }: { children: ReactNode }) {
  const [store] = useState(() => {
    saveDictionaryCache({
      schema_version: 1,
      scope: 'fixture',
      checked_at: Date.now(),
      snapshot: DICTIONARY_SNAPSHOT,
    })
    return new DictionaryStore('fixture', async () => ({
      notModified: false,
      etag: 'test-etag',
      data: DICTIONARY_SNAPSHOT,
    }))
  })
  return <DictionaryContext value={store}>{children}</DictionaryContext>
}
