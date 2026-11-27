# PWA de eShop

## 1. Qué es una PWA

Una Progressive Web App permite que eShop se comporte como una aplicación instalable desde navegadores compatibles. Usa un Web App Manifest, un Service Worker y HTTPS/localhost para ofrecer instalación, caché segura de recursos y una experiencia offline básica.

## 2. Web App Manifest

El manifest se configura desde `vite.config.js` con `vite-plugin-pwa`. Define nombre, descripción, idioma `es-MX`, colores, `start_url`, `scope`, modo `standalone` e iconos PNG de 192, 512 y 512 maskable.

El build genera `dist/manifest.webmanifest` y copia los iconos desde `public/icons/`.

## 3. Service Worker

El Service Worker personalizado vive en `src/sw.js` y se compila a `dist/sw.js` mediante la estrategia `injectManifest`. Workbox inyecta el precaché en `self.__WB_MANIFEST` sin crear un segundo precaché manual.

## 4. Register

React registra el Service Worker desde `src/pwa/registerServiceWorker.js` usando `workbox-window`. El registro verifica soporte de Service Worker y contexto seguro, evita registros duplicados en `React.StrictMode`, informa errores en consola y expone eventos para la interfaz.

URLs utilizadas:

- Desarrollo con `npm run dev`: `/dev-sw.js?dev-sw`, registrado como `type: 'module'`.
- Producción/preview: `/sw.js`.

En DevTools: **Application → Service Workers** debe verse el Service Worker con scope `/`.

## 5. Install

Durante `install`, Workbox precachea archivos esenciales generados por Vite: HTML, JS, CSS, manifest, iconos y `offline.html`. La instalación no depende de las APIs externas.

## 6. Waiting

Si hay una versión nueva y una pestaña sigue controlada por la versión anterior, la nueva queda en `waiting`. eShop muestra:

> Hay una nueva versión de eShop disponible.

Acciones:

- **Actualizar ahora**: envía `SKIP_WAITING` al Service Worker.
- **Más tarde**: oculta el aviso para no interrumpir compras.

## 7. Activate

En `activate`, el Service Worker toma control con `clientsClaim()` y Workbox limpia precachés antiguos con `cleanupOutdatedCaches()`. La limpieza manual adicional solo apunta a cachés obsoletas con prefijo de eShop, evitando borrar cachés de otras apps.

## 8. Fetch

El Service Worker observa eventos `fetch` y Workbox aplica rutas seguras. No devuelve `index.html` a APIs porque el fallback de navegación solo aplica a solicitudes de navegación del navegador.

## 9. Estrategias de caché

| Recurso | Estrategia |
|---|---|
| JS/CSS/HTML/manifest generados | Workbox Precache |
| Iconos, imágenes y fuentes same-origin | Cache First con límite de entradas y antigüedad |
| Imágenes de productos same-origin o de Catalog.API | Stale While Revalidate con límites |
| Navegación React | Network First con fallback a `offline.html` |
| Auth, carrito, órdenes, tickets y APIs configuradas | Network Only |
| POST, PUT, PATCH, DELETE | Network Only / sin caché |

No se cachean tokens JWT, respuestas con `Authorization`, carritos, órdenes, tickets PDF ni documentos privados.

## 10. Modo offline

`public/offline.html` se precachea y se muestra como fallback si no hay conexión al navegar. Indica que algunas funciones requieren conexión para consultar productos actualizados, administrar el carrito y realizar pedidos.

La aplicación también muestra un aviso discreto de conectividad con `navigator.onLine` y eventos `online`/`offline`. No se hacen pings constantes a microservicios.

## 11. Instalar eShop desde Chrome

eShop no muestra un botón personalizado de instalación. La instalación queda a cargo de Google Chrome desde su propia interfaz, de forma similar a otras PWAs instalables.

Para probarlo:

1. Ejecutar `npm run build`.
2. Ejecutar `npm run preview`.
3. Abrir la URL local en Google Chrome, por ejemplo `http://localhost:4173`.
4. Confirmar en **DevTools → Application → Manifest** que el manifest carga sin errores.
5. Confirmar en **DevTools → Application → Service Workers** que `/sw.js` está registrado y activado.
6. Si Chrome considera que se cumplen las condiciones de instalación, mostrará su opción nativa de instalación en la barra de direcciones o en el menú del navegador.
7. Instalar desde Chrome y verificar que eShop abre en una ventana independiente por `display: standalone`.

Chrome controla cuándo y cómo muestra la opción de instalación. No todas sus versiones, perfiles, sistemas operativos o políticas empresariales muestran el icono de la misma manera.

## 12. Detectar actualizaciones

`workbox-window` detecta `installed`, `waiting`, `activated`, `controlling` y `redundant`. La actualización controlada usa `messageSkipWaiting()` y recarga una sola vez al recibir `controllerchange`.

## 13. Pruebas desde Chrome DevTools

1. Ejecutar `npm run build`.
2. Ejecutar `npm run preview`.
3. Abrir la URL indicada por Vite Preview.
4. Ir a **Application → Service Workers**.
5. Verificar registro, estado `activated` y scope `/`.
6. Revisar **Application → Manifest** para comprobar installability, nombre e iconos.
7. Revisar **Application → Cache Storage** para ver precache y cachés runtime.
8. En **Network**, comprobar qué recursos tienen origen `ServiceWorker`.
9. Activar **Offline** y navegar para comprobar `offline.html`.
10. Para `waiting`, mantener una pestaña abierta, cambiar `src/sw.js`, ejecutar de nuevo build/preview y actualizar otra pestaña.

## 14. Compilar y probar

```bash
npm install
npm run lint
npm run dev
npm run build
npm run preview
```

La PWA solo se registra en contextos seguros: `localhost` o HTTPS.

En desarrollo, abrir `http://localhost:5173/`. El Service Worker de desarrollo debe responder como JavaScript desde `http://localhost:5173/dev-sw.js?dev-sw`. Si aparece un error MIME indicando `text/html`, significa que el navegador está intentando registrar una URL incorrecta o conserva un Service Worker antiguo.

## 15. Unregister

Para eliminar el registro: **Application → Service Workers → Unregister**. También se puede limpiar caché desde **Application → Storage → Clear site data**.

Existe una función de diagnóstico en `src/pwa/registerServiceWorker.js`, pero no se expone como botón público.

Para limpiar restos de desarrollo anteriores en `localhost:5173`:

1. Abrir `http://localhost:5173/`.
2. DevTools → **Application → Service Workers**.
3. Pulsar **Unregister** solo en registros de `http://localhost:5173/`.
4. DevTools → **Application → Storage**.
5. Pulsar **Clear site data** para ese origen.
6. Recargar la página.

No se deben eliminar registros de otros orígenes ni de otras aplicaciones.

## 16. React Router y producción

La app usa `BrowserRouter`. En producción, el servidor que sirva `dist/` debe redirigir rutas profundas de frontend a `index.html`, pero no debe redirigir rutas de API. Las APIs deben estar accesibles desde los dispositivos de los usuarios mediante HTTPS en producción.

La instalación nativa de Chrome también requiere un contexto seguro: `localhost` durante desarrollo o HTTPS en producción.

## 17. Limitaciones offline

- No se simulan compras exitosas sin conexión.
- No se inventa disponibilidad de productos.
- No hay Background Sync para compras, pagos ni creación de órdenes.
- Catálogo, carrito, órdenes y tickets requieren microservicios disponibles.
- `navigator.onLine` solo indica conectividad general; no garantiza que los cinco microservicios estén accesibles.

## 18. Seguridad JWT y compras

Los JWT siguen almacenándose en `sessionStorage` por la implementación existente. El Service Worker no guarda respuestas autenticadas ni cabeceras `Authorization` en Cache Storage. Las operaciones sensibles se ejecutan solo por red para evitar reutilización accidental de datos entre usuarios.
