import ConnectivityStatus from './ConnectivityStatus.jsx'
import PWAUpdatePrompt from './PWAUpdatePrompt.jsx'
import { usePWA } from './usePWA.js'

function PWAStatus() {
  const pwa = usePWA()

  return (
    <>
      <ConnectivityStatus />
      <PWAUpdatePrompt
        needRefresh={pwa.needRefresh}
        onRefresh={pwa.refreshApp}
        onDismiss={pwa.dismissUpdate}
      />
    </>
  )
}

export default PWAStatus
