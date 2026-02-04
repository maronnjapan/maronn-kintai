import type { FC, PropsWithChildren } from 'hono/jsx'

interface ModalProps {
  id: string
  title: string
}

export const Modal: FC<PropsWithChildren<ModalProps>> = ({
  id,
  title,
  children,
}) => {
  return (
    <div class="modal" id={id}>
      <div class="modal-backdrop" onclick={`closeModal('${id}')`}></div>
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title">{title}</h2>
          <button
            class="modal-close"
            onclick={`closeModal('${id}')`}
            type="button"
            aria-label="閉じる"
          >
            x
          </button>
        </div>
        <div class="modal-body">{children}</div>
      </div>
    </div>
  )
}

// モーダルのスクリプト
export const modalScript = `
<script>
function openModal(id) {
  document.getElementById(id).classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  document.body.style.overflow = '';
}

// ESCキーでモーダルを閉じる
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal.open').forEach(function(modal) {
      modal.classList.remove('open');
    });
    document.body.style.overflow = '';
  }
});
</script>
`
