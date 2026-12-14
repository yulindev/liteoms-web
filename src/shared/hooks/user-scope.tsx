import { createContext } from 'react'

/** 应用提供已认证账号作用域；共享 UI 不依赖业务身份模块，无作用域时不持久化。 */
export const UserScopeContext = createContext<string | undefined>(undefined)
