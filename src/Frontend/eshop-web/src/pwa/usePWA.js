import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  isServiceWorkerSupported,
  registerServiceWorker,
  unregisterServiceWorkerForDiagnostics,
  updateServiceWorker,
} from './registerServiceWorker.js'

export function usePWA() {
  const [serviceWorkerState, setServiceWorkerState] = useState({
    supported: isServiceWorkerSupported(),
    registered: false,
    registration: null,
    currentState: null,
    needRefresh: false,
    offlineReady: false,
    error: null,
  })

  useEffect(() => {
    const unsubscribe = registerServiceWorker((eventName, payload) => {
      if (eventName === 'unsupported') {
        setServiceWorkerState((current) => ({ ...current, supported: false }))
        return
      }

      if (eventName === 'registered') {
        setServiceWorkerState((current) => ({
          ...current,
          registered: true,
          registration: payload,
          error: null,
        }))
        return
      }

      if (eventName === 'statechange') {
        setServiceWorkerState((current) => ({ ...current, currentState: payload.state }))
        return
      }

      if (eventName === 'installed') {
        setServiceWorkerState((current) => ({
          ...current,
          offlineReady: !payload.isUpdate,
          needRefresh: Boolean(payload.isUpdate),
        }))
        return
      }

      if (eventName === 'waiting') {
        setServiceWorkerState((current) => ({ ...current, needRefresh: true }))
        return
      }

      if (eventName === 'activated') {
        setServiceWorkerState((current) => ({ ...current, currentState: 'activated' }))
        return
      }

      if (eventName === 'redundant') {
        setServiceWorkerState((current) => ({ ...current, currentState: 'redundant' }))
        return
      }

      if (eventName === 'error') {
        setServiceWorkerState((current) => ({ ...current, error: payload }))
      }
    })

    return unsubscribe
  }, [])

  const refreshApp = useCallback(() => {
    updateServiceWorker()
  }, [])

  const dismissUpdate = useCallback(() => {
    setServiceWorkerState((current) => ({ ...current, needRefresh: false }))
  }, [])

  const unregisterForDiagnostics = useCallback(() => unregisterServiceWorkerForDiagnostics(), [])

  return useMemo(
    () => ({
      ...serviceWorkerState,
      refreshApp,
      dismissUpdate,
      unregisterForDiagnostics,
    }),
    [dismissUpdate, refreshApp, serviceWorkerState, unregisterForDiagnostics],
  )
}
