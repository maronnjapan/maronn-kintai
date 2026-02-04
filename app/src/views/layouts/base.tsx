import type { FC, PropsWithChildren } from 'hono/jsx'
import { toastScript } from '../components/Toast'
import { menuScript } from '../components/Menu'
import { modalScript } from '../components/Modal'

type BaseLayoutProps = PropsWithChildren<{
  title?: string
}>

export const BaseLayout: FC<BaseLayoutProps> = ({
  title = '勤怠管理',
  children,
}) => {
  return (
    <html lang="ja">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{title}</title>
        <script src="https://unpkg.com/htmx.org@2.0.4"></script>
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body hx-boost="true">
        {children}
        <div id="toast-container"></div>
        <div
          dangerouslySetInnerHTML={{
            __html: toastScript + menuScript + modalScript,
          }}
        />
      </body>
    </html>
  )
}
