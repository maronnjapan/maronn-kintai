import { Hono } from 'hono'
import { BaseLayout } from './views/layouts/base'
import { css } from './styles'

const app = new Hono()

// CSS配信
app.get('/styles.css', (c) => {
  return c.text(css, 200, { 'Content-Type': 'text/css' })
})

// サンプルページ
app.get('/', (c) => {
  return c.html(
    <BaseLayout title="勤怠管理">
      <div class="container">
        <h1>勤怠管理アプリ</h1>
        <p>Hono JSX + htmx</p>
        <div
          hx-get="/api/sample"
          hx-trigger="click"
          hx-swap="innerHTML"
          style="cursor: pointer; padding: 1rem; background: #f0f0f0; margin-top: 1rem;"
        >
          クリックしてhtmxをテスト
        </div>
      </div>
    </BaseLayout>
  )
})

// htmxテスト用エンドポイント
app.get('/api/sample', (c) => {
  return c.html(<p>htmxで読み込まれました: {new Date().toLocaleTimeString('ja-JP')}</p>)
})

export default app
