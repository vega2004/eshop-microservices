import { useEffect, useRef, useState } from 'react'
import { useOnlineStatus } from './useOnlineStatus.js'

function ConnectivityStatus() {
  const isOnline = useOnlineStatus()
  const [hasChanged, setHasChanged] = useState(false)
  const firstRenderRef = useRef(true)

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false
      return
    }

    setHasChanged(true)
  }, [isOnline])

  if (isOnline && !hasChanged) {
    return null
  }

  return (
    <div
      className={isOnline ? 'connectivity-banner connectivity-banner--online' : 'connectivity-banner'}
      role="status"
      aria-live="polite"
    >
      {isOnline
        ? 'La conexión parece estar disponible de nuevo.'
        : 'No tienes conexión. Algunas funciones de eShop requieren Internet.'}
    </div>
  )
}

export default ConnectivityStatus
