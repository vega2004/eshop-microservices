import { Workbox } from 'workbox-window'

const callbacks = new Set()
let workboxInstance = null
let registrationPromise = null
let refreshing = false

function getServiceWorkerRegistrationOptions() {
  if (import.meta.env.DEV) {
    return {
      scriptURL: '/dev-sw.js?dev-sw',
      options: {
        scope: '/',
        type: 'module',
      },
    }
  }

  return {
    scriptURL: '/sw.js',
    options: {
      scope: '/',
    },
  }
}

function notify(eventName, payload) {
  callbacks.forEach((callback) => callback(eventName, payload))
}

function log(message, data) {
  if (import.meta.env.DEV) {
    console.info(`[eShop PWA] ${message}`, data ?? '')
  }
}

function observeWorkerState(worker) {
  if (!worker) {
    return
  }

  notify('statechange', { state: worker.state, worker })

  worker.addEventListener('statechange', () => {
    log(`Service Worker state: ${worker.state}`)
    notify('statechange', { state: worker.state, worker })

    if (worker.state === 'installed') {
      notify('installed', { worker, isUpdate: Boolean(navigator.serviceWorker.controller) })
    }

    if (worker.state === 'activated') {
      notify('activated', { worker })
    }

    if (worker.state === 'redundant') {
      notify('redundant', { worker })
    }
  })
}

function setupControllerChangeListener() {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    notify('controllerchange')

    if (refreshing) {
      return
    }

    refreshing = true
    window.location.reload()
  })
}

function setupWorkbox() {
  if (workboxInstance) {
    return workboxInstance
  }

  const { scriptURL, options } = getServiceWorkerRegistrationOptions()

  log(`using Service Worker script: ${scriptURL}`)
  workboxInstance = new Workbox(scriptURL, options)

  workboxInstance.addEventListener('installed', (event) => {
    log(event.isUpdate ? 'updated and installed' : 'installed for the first time')
    notify('installed', event)
  })

  workboxInstance.addEventListener('waiting', (event) => {
    log('new Service Worker is waiting')
    notify('waiting', event)
  })

  workboxInstance.addEventListener('activated', (event) => {
    log(event.isUpdate ? 'updated Service Worker activated' : 'Service Worker activated')
    notify('activated', event)
  })

  workboxInstance.addEventListener('redundant', (event) => {
    log('Service Worker became redundant', event)
    notify('redundant', event)
  })

  workboxInstance.addEventListener('controlling', (event) => {
    log('Service Worker is controlling the page')
    notify('controlling', event)
  })

  workboxInstance.addEventListener('message', (event) => {
    notify('message', event)
  })

  return workboxInstance
}

export function isServiceWorkerSupported() {
  return 'serviceWorker' in navigator && window.isSecureContext
}

export function registerServiceWorker(callback) {
  if (callback) {
    callbacks.add(callback)
  }

  if (!isServiceWorkerSupported()) {
    notify('unsupported')
    return () => callbacks.delete(callback)
  }

  if (!registrationPromise) {
    setupControllerChangeListener()
    const wb = setupWorkbox()

    registrationPromise = wb
      .register()
      .then((registration) => {
        log('registered', registration)
        notify('registered', registration)
        observeWorkerState(registration.installing)
        observeWorkerState(registration.waiting)
        observeWorkerState(registration.active)

        if (registration.waiting) {
          notify('waiting', { sw: registration.waiting, isUpdate: true })
        }

        registration.addEventListener('updatefound', () => {
          log('update found')
          notify('updatefound', registration)
          observeWorkerState(registration.installing)
        })

        return registration
      })
      .catch((error) => {
        console.error('[eShop PWA] Service Worker registration failed.', error)
        notify('error', error)
        return null
      })
  }

  return () => callbacks.delete(callback)
}

export function updateServiceWorker() {
  if (!workboxInstance) {
    return
  }

  workboxInstance.messageSkipWaiting()
}

export async function unregisterServiceWorkerForDiagnostics() {
  if (!isServiceWorkerSupported()) {
    return false
  }

  const registrations = await navigator.serviceWorker.getRegistrations()
  const results = await Promise.all(
    registrations
      .filter((registration) => registration.scope === new URL('/', window.location.origin).href)
      .map((registration) => registration.unregister()),
  )

  return results.some(Boolean)
}

export function getServiceWorkerScriptURL() {
  return getServiceWorkerRegistrationOptions().scriptURL
}
