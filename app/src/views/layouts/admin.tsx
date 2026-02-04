import type { FC, PropsWithChildren } from 'hono/jsx'
import type { SessionUser } from '../../types'
import { BaseLayout } from './base'
import { Menu } from '../components/Menu'

type AdminLayoutProps = PropsWithChildren<{
  title?: string
  user: SessionUser
}>

export const AdminLayout: FC<AdminLayoutProps> = ({
  title = '管理画面',
  user,
  children,
}) => {
  return (
    <BaseLayout title={title}>
      <div class="app-container admin">
        <header class="header">
          <Menu user={user} />
          <h1 class="header-title">{title}</h1>
          <div class="header-user">{user.name}</div>
        </header>
        <main class="main-content admin-content">{children}</main>
      </div>
    </BaseLayout>
  )
}
