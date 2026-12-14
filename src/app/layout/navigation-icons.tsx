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

/** 使用允许列表引用 Ant Design 官方图标，未来后台配置不能执行任意组件。 */
export function navigationIcon(key: string) {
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
    role: TeamOutlined,
    menu: AppstoreOutlined,
  }
  const Icon = icons[key as keyof typeof icons] ?? AppstoreOutlined
  return <Icon aria-hidden />
}
