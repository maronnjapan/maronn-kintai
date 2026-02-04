import type { FC } from 'hono/jsx'

type ToastType = 'success' | 'error'

interface ToastProps {
  message: string
  type: ToastType
}

export const Toast: FC<ToastProps> = ({ message, type }) => {
  const className = `toast toast-${type}`

  return (
    <div
      class={className}
      id="toast"
      hx-swap-oob="true"
    >
      <span class="toast-message">{message}</span>
      <button
        class="toast-close"
        onclick="this.parentElement.remove()"
        type="button"
      >
        x
      </button>
    </div>
  )
}

// トースト表示用のスクリプト（クライアント側で使用）
export const toastScript = `
<script>
function showToast(message, type) {
  const existing = document.getElementById('toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'toast';
  toast.className = 'toast toast-' + type;
  toast.innerHTML = '<span class="toast-message">' + message + '</span><button class="toast-close" onclick="this.parentElement.remove()" type="button">x</button>';
  document.body.appendChild(toast);

  setTimeout(function() {
    if (document.getElementById('toast')) {
      document.getElementById('toast').remove();
    }
  }, 3000);
}

// htmxのレスポンスからトーストを表示
document.body.addEventListener('htmx:afterSwap', function(evt) {
  const toast = document.getElementById('toast');
  if (toast) {
    setTimeout(function() {
      if (document.getElementById('toast')) {
        document.getElementById('toast').remove();
      }
    }, 3000);
  }
});
</script>
`
