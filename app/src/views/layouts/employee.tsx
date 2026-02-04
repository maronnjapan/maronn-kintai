import type { FC, PropsWithChildren } from 'hono/jsx'
import type { SessionUser } from '../../types'
import { BaseLayout } from './base'
import { Menu } from '../components/Menu'

type EmployeeLayoutProps = PropsWithChildren<{
  title?: string
  user: SessionUser
}>

export const EmployeeLayout: FC<EmployeeLayoutProps> = ({
  title = '勤怠管理',
  user,
  children,
}) => {
  return (
    <BaseLayout title={title}>
      <div class="app-container">
        <header class="header">
          <Menu user={user} />
          <h1 class="header-title">{title}</h1>
          <div class="header-user">{user.name}</div>
        </header>
        <main class="main-content">{children}</main>
      </div>
    </BaseLayout>
  )
}
