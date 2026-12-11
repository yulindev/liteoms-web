/** 当前激活页面的请求归属，只在应用布局切页时同步。 */
let activeOwner: string | undefined
/** 提交数量独立于 Activity 的 Effect 生命周期，请求结束才释放。 */
const counts = new Map<string, number>()

/** 切页不会改变已经发出的请求归属。 */
export function setMutationOwner(owner?: string) {
  activeOwner = owner
}

/** 查询指定页面实例的在途写请求数；用于关闭、刷新及退出保护。 */
export function mutationCount(owner: string) {
  return counts.get(owner) ?? 0
}

/** 在请求开始时登记当前所属页，返回可重复调用的完成函数。 */
export function trackMutation(method: string, path: string) {
  const owner = activeOwner
  if (!owner || method === 'GET' || path === '/auth/login' || path === '/auth/logout') {
    return () => {}
  }
  counts.set(owner, mutationCount(owner) + 1)
  // finally 或异常处理可能重复调用，完成函数只释放一次。
  let finished = false
  return () => {
    if (finished) {
      return
    }
    finished = true
    const remaining = mutationCount(owner) - 1
    if (remaining > 0) {
      counts.set(owner, remaining)
    } else {
      counts.delete(owner)
    }
  }
}
