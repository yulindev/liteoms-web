import { describe, expect, it } from 'vitest'
import { sessionFixture } from '../../../tests/access-fixtures'
import { authorizedRoutes } from './authorized-navigation'
import { allowedRoute } from '../router/route-access'

describe('授权导航和本地页面注册', () => {
  it('目录改名、移动后页面路径保持稳定，模块归属来自授权树', () => {
    const user = sessionFixture()
    const product = authorizedRoutes(user).find((entry) => entry.route.id === 'products')!
    const inventory = user.access.navigation.find((node) => node.code === 'inventory')!
    product.module.children = product.module.children.filter((node) => node.id !== product.menu.id)
    product.menu.name_zh = '新商品标题'
    product.menu.parent_id = inventory.id
    inventory.children.push(product.menu)
    expect(allowedRoute('/products', user)?.moduleId).toBe(String(inventory.id))
    expect(
      authorizedRoutes(user).find((entry) => entry.route.id === 'products')?.menu.name_zh,
    ).toBe('新商品标题')
  })
  it('未知组件不注册，撤销页面访问后不能通过旧路径恢复', () => {
    const user = sessionFixture()
    const product = authorizedRoutes(user).find((entry) => entry.route.id === 'products')!
    product.menu.route_id = 'unregistered-component'
    expect(allowedRoute('/products', user)).toBeUndefined()
    user.access.route_ids = user.access.route_ids.filter((id) => id !== 'orders')
    expect(allowedRoute('/orders', user)).toBeUndefined()
  })
})
