import { ReloadOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, Skeleton, Spin } from 'antd'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { useAccess } from '../../../shared/access/access'
import { formatDateTime } from '../../../shared/i18n/format'
import { WarehouseSelect } from '../../warehouses/components/WarehouseSelect'
import { useDashboard } from '../hooks/use-dashboard'
import {
  DashboardMetrics,
  DashboardQueues,
  WarehouseOverview,
} from '../components/DashboardSections'

/** 工作台只读汇总及导航，不复制业务页面的写入流程。 */
export function HomePage({
  quickLinks,
  onNavigate,
}: {
  quickLinks: readonly { path: string; titleKey: string; icon: ReactNode }[]
  onNavigate: (path: string) => void
}) {
  const { t } = useTranslation()
  const { can } = useAccess()
  const [warehouse, setWarehouse] = useState<number>()
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState(false)
  const state = useDashboard(warehouse, page)
  useEffect(() => {
    if (state.invalidWarehouse) {
      setNotice(true)
      setWarehouse(undefined)
      setPage(1)
    }
  }, [state.invalidWarehouse])
  const hasBusiness = ['order:read', 'import:read', 'inventory:read'].some(can)
  /** 显式条件覆盖缓存页原查询，仓库条件随跳转传递，业务草稿仍由目标页面保留。 */
  function go(path: string, filters: Record<string, string>) {
    const params = new URLSearchParams({
      ...(warehouse ? { warehouse_id: String(warehouse) } : {}),
      ...filters,
    })
    onNavigate(path + '?' + params.toString())
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {hasBusiness && (
          <WarehouseSelect
            value={warehouse}
            onChange={(id) => {
              setNotice(false)
              setWarehouse(id)
              setPage(1)
            }}
          />
        )}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {state.data && (
            <span>{t('dash.updated', { time: formatDateTime(state.data.generated_at) })}</span>
          )}
          <Button
            icon={<ReloadOutlined />}
            loading={state.loading}
            onClick={state.refresh}
          >
            {t('dash.refresh')}
          </Button>
        </div>
      </div>
      {notice && (
        <Alert
          type="warning"
          title={t('dash.warehouseGone')}
          closable
          onClose={() => setNotice(false)}
        />
      )}
      {state.error && (
        <Alert
          type="error"
          showIcon
          title={state.error}
          description={state.data ? t('dash.stale') : undefined}
          action={
            <Button
              size="small"
              onClick={state.refresh}
            >
              {t('dash.retry')}
            </Button>
          }
        />
      )}
      {state.loading && !state.data && (
        <div
          role="status"
          aria-label={t('dash.loading')}
        >
          <Skeleton
            active
            paragraph={{ rows: 6 }}
          />
        </div>
      )}
      {state.data && (
        <Spin
          spinning={state.loading}
          delay={200}
        >
          <div
            className="flex flex-col gap-4"
            aria-busy={state.loading}
          >
            {!state.data.orders && !state.data.imports && !state.data.inventory && (
              <Empty description={t('dash.noPermission')} />
            )}
            <DashboardMetrics
              data={state.data}
              go={go}
            />
            <DashboardQueues
              data={state.data}
              go={go}
            />
            {state.data.inventory && (
              <WarehouseOverview
                value={state.data.inventory}
                page={page}
                onPage={setPage}
                go={go}
              />
            )}
          </div>
        </Spin>
      )}
      <Card
        title={t('dashboard.quick')}
        size="small"
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quickLinks.map((link) => (
            <Button
              key={link.path}
              icon={link.icon}
              onClick={() => onNavigate(link.path)}
            >
              {t(link.titleKey)}
            </Button>
          ))}
        </div>
      </Card>
    </>
  )
}
