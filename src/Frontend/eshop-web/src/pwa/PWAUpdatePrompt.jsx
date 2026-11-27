function PWAUpdatePrompt({ needRefresh, onRefresh, onDismiss }) {
  if (!needRefresh) {
    return null
  }

  return (
    <section className="pwa-toast" aria-live="polite" aria-label="Actualización de eShop">
      <div>
        <strong>Hay una nueva versión de eShop disponible.</strong>
        <p>Actualiza cuando no estés finalizando una compra.</p>
      </div>
      <div className="pwa-toast__actions">
        <button className="pwa-toast__primary" type="button" onClick={onRefresh}>
          Actualizar ahora
        </button>
        <button className="pwa-toast__secondary" type="button" onClick={onDismiss}>
          Más tarde
        </button>
      </div>
    </section>
  )
}

export default PWAUpdatePrompt
