import {
  AppstoreOutlined,
  DatabaseOutlined,
  HomeOutlined,
  ImportOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  BookOutlined,
  ClusterOutlined,
} from '@ant-design/icons'

import type { RouteMetadata } from '../router/route-metadata'

/** 使用允许列表引用 Ant Design 官方图标，未来后台配置不能执行任意组件。 */
export function navigationIcon(key: RouteMetadata['iconKey']) {
  const icons = {
    home: HomeOutlined,
    product: AppstoreOutlined,
    stock: DatabaseOutlined,
    warehouse: ShopOutlined,
    order: ShoppingCartOutlined,
    channel: ClusterOutlined,
    import: ImportOutlined,
    dictionary: BookOutlined,
    user: TeamOutlined,
  }
  const Icon = icons[key]
  return <Icon aria-hidden />
}
