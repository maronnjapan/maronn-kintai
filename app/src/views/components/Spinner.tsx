import type { FC } from 'hono/jsx'

export const Spinner: FC = () => {
  return (
    <div class="spinner htmx-indicator">
      <div class="spinner-inner"></div>
    </div>
  )
}

export const SpinnerOverlay: FC = () => {
  return (
    <div class="spinner-overlay htmx-indicator">
      <div class="spinner">
        <div class="spinner-inner"></div>
      </div>
    </div>
  )
}
