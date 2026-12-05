# Laixia · Hotel mobile

App mobile en React Native, Expo SDK 58, TypeScript y Expo Router. Interfaz en español para Android e iOS; también incluye soporte web.

## Identidad visual

La referencia es `BRANCH_Y_COLORES.md`. Los tokens están centralizados en `src/theme.ts`: login oscuro con degradados violetas, campos con borde de foco y calendario con el tema claro del panel. La marca visible es Laixia, con símbolo L y descripción “Gestión hotelera”. Los estados usan los colores semánticos documentados; sus fondos suaves se derivan con transparencia. Las credenciales demo y el scheme interno `estadia` se conservan para no cambiar el acceso ni los enlaces existentes.

## Iniciar

Requiere Node.js 22.13+ (probado con Node 24).

```bash
cd E:\Sergio\hotel-mobile
npm install
npm start
```

Abrí el QR con Expo Go compatible con SDK 58, en la misma red. Podés usar `npm run android` con emulador configurado o `npm run web` para el navegador. En Windows, si PowerShell bloquea scripts, usá `npm.cmd` y `npx.cmd` en lugar de `npm` y `npx`.

## Modo oscuro

En la cabecera del calendario, el botón de luna activa el modo oscuro y cambia a sol para volver al claro. Usa las dos paletas de `BRANCH_Y_COLORES.md` y adapta tarjetas, calendario, estados y barra de estado. La preferencia se guarda en el dispositivo (SecureStore en Android/iOS y localStorage en web), incluso al cerrar sesión. Si todavía no elegiste un tema, empieza en claro. El login conserva su identidad oscura original.

## Acceso demo

- Email: `demo@estadia.app`
- Contraseña: `Demo1234!`
- El botón “Completar credenciales” carga estos valores, pero no inicia sesión automáticamente.

Sin configuración, la aplicación usa **autenticación simulada**, no un servidor real. El modo demo muestra la habitación ID 4, número 1, capacidad 2, sin camas extra, con todos los días del mes consultado disponibles y sin reservas.

## Funcionalidades

- Login con validación, mostrar/ocultar contraseña, errores y estado de carga.
- Sesión persistida con SecureStore en Android/iOS (nunca se guarda la contraseña). Web usa sessionStorage, solo para esa pestaña.
- Home protegido: no permite volver al calendario después de cerrar sesión.
- Calendario mensual de lunes a domingo, selección de habitación y fecha, consultas por mes al navegar e “Ir a hoy” para volver al mes actual.
- Conteo de días disponibles por habitación y mes, estados por color **y texto**, capacidad y detalle de reservas.
- Actualización al deslizar hacia abajo, manejo de errores y datos vacíos.
- Bienvenida personalizada con el nombre del usuario mientras carga el primer calendario. El texto tiene un pulso suave y la pantalla se desvanece solo al recibir datos válidos; en caso de error permite reintentar o cerrar sesión. Respeta la preferencia de reducir movimiento y no reaparece durante las actualizaciones del calendario.

## Conectar tu API

Copiá `.env.example` a `.env.local` y configurá:

```dotenv
EXPO_PUBLIC_DEMO_MODE=false
EXPO_PUBLIC_API_URL=https://tu-api.com
EXPO_PUBLIC_LOGIN_PATH=/api/mobile/auth/login
EXPO_PUBLIC_LOGIN_COMPANY_PATH=/api/mobile/auth/login/company
EXPO_PUBLIC_CALENDAR_PATH=/api/mobile/calendar
```

Reiniciá Expo luego de modificar las variables. Las variables `EXPO_PUBLIC_*` son públicas: no coloques secretos. En un celular, `localhost` apunta al celular; para un servidor local usá la IP LAN de tu computadora. Usá HTTPS en producción. En web, el backend debe permitir CORS para el origen de la app.

### Contrato provisional (ajustar a tu backend)

`POST /api/mobile/auth/login`, body:

```json
{ "email": "usuario@hotel.com", "password": "contraseña" }
```

Respuesta aceptada: `{ "token": "...", "companies": [{ "id": 1, "name": "Hotel", "role": "OWNER" }] }`, también dentro de `data`.

Al seleccionar un hotel, `POST /api/mobile/auth/login/company` envía `{ "companyId": 1, "token": "<token inicial de Supabase>" }`. Espera `{ "data": { "token": "<token móvil>", "tokenType": "Bearer", "expiresAt": "2030-01-01T00:00:00Z", "user": { "id": 1, "username": "usuario", "role": "OWNER", "name": "Nombre", "email": "usuario@hotel.com", "companyId": 1, "companyName": "Hotel" } } }`. El calendario se habilita únicamente después de validar esta respuesta y guardar el token móvil, su tipo, vencimiento y usuario en SecureStore (sessionStorage en web). Se descarta el token inicial tras completar la selección. Un error permite reintentar sin perder la lista de hoteles. Las sesiones del flujo anterior requieren volver a iniciar sesión.

Las rutas se agregan a `EXPO_PUBLIC_API_URL`. El ejemplo usa el origen sin prefijos. Si tu base ya termina en `/api/mobile`, configurá las rutas como `/auth/login`, `/auth/login/company` y `/calendar` para no duplicar el prefijo. No se utiliza la ruta web `/api/auth/login/company` ni su cookie `gh_token`: si la respuesta solo incluye `{ user }`, la app muestra un error de contrato y no abre el calendario.

`GET /api/mobile/calendar?from=2026-11-01&to=2026-11-30` envía `Authorization: Bearer <accessToken móvil>`, nunca el token inicial, y espera el envelope `{ "data": { "from", "to", "days", "rooms" } }`. La primera consulta carga el mes actual; las flechas consultan el primer y último día inclusivos de cada mes, incluidos febrero bisiesto y cambios de año. “Ir a hoy” vuelve al mes actual y lo consulta si estaba mostrando otro. Refrescar o registrar una entrada/salida vuelve a consultar el mes visible, conservando la habitación si existe. Las respuestas anteriores se descartan al navegar y no se muestran datos de otro mes bajo el título nuevo. Se puede reintentar o seguir navegando después de un error. La sesión renueva el token cuando corresponde antes de consultar; ante un 401 reintenta la operación una sola vez tras renovar. El backend debe validar permisos y vencimiento del token; proteger rutas en el cliente no reemplaza esa validación.

Cada `rooms[n].cells[i]` corresponde a `days[i]`. La app valida fechas y cantidad de celdas para evitar mostrar disponibilidad incorrecta. Los estados reconocidos son `AVAILABLE`, `RESERVED`, `OCCUPIED`, `BOOKED` y `BLOCKED`; cualquier otro se muestra como texto con color neutro. Como aún no compartiste el esquema de una reserva, sus campos se muestran en JSON sin asumir nombres ni modificar datos.

Los endpoints y requests están en `src/services/api.ts`. La recuperación de contraseña no está implementada.

### Mantener la sesión móvil

El segundo login admite `data.accessToken` (preferido) o su alias `data.token`, además de `tokenType`, `expiresAt`, `refreshToken`, `refreshExpiresAt` y `user`. El refresh es opaco de 64 caracteres y conserva el vencimiento absoluto de **30 días desde el login**; el access token dura **15 minutos**. Ambos se guardan juntos en SecureStore, sin almacenar la contraseña. Web mantiene el alcance por pestaña con sessionStorage.

- Antes de consultar el calendario o registrar una entrada/salida se obtiene un access token vigente. Si falta menos de un minuto o ya venció, se envía `POST /api/mobile/auth/refresh` con `{ "refreshToken": "..." }`, sin Bearer. La respuesta se valida para el mismo hotel, se reemplaza el par completo y se actualizan los datos del usuario.
- Las renovaciones simultáneas se agrupan en una sola solicitud. Un 401 de una operación protegida permite una única renovación/repetición; no se repiten operaciones por errores de red, 403 o 5xx.
- Antes de enviar el refresh se marca en almacenamiento como no reutilizable. Si se pierde la respuesta, se rechaza la renovación o no se puede guardar el nuevo par, hay que iniciar sesión de nuevo. No se reenvía el refresh anterior porque el backend revocaría toda la familia al detectar reutilización. Si falla guardar el marcador previo, no se envía el refresh.
- Al cerrar sesión se borran las credenciales locales y se intenta revocar la familia mediante `POST /api/mobile/auth/logout` con el refresh token, sin Bearer. Si no hay conexión, el cierre local se completa, pero no se garantiza la revocación remota. Respuestas tardías no pueden volver a abrir una sesión cerrada.
- Las rutas de refresh/logout se derivan de la ruta de login por hotel, para no duplicar `/api/mobile`. No hacen falta nuevas variables de entorno.
- Las sesiones previas sin refresh siguen funcionando hasta vencer su access token. Iniciá sesión una vez con el backend actualizado para obtener el nuevo par. Después no se vuelve a pedir contraseña por cada vencimiento de 15 minutos; sí al vencer los 30 días o perder autorización.

### Ingresar con huella o biometría

Después de iniciar sesión con el backend actualizado, el calendario muestra **Ingresar con huella**. Es opt-in y solo está disponible en Android/iOS con biometría fuerte registrada, compatible con SecureStore. Web conserva su login normal y no muestra esta opción. La app nunca recibe ni guarda datos de las huellas o del rostro.

- Al activar, se guarda la sesión con `requireAuthentication: true`, un alias de Keystore/Keychain separado y `WHEN_UNLOCKED_THIS_DEVICE_ONLY`. Android ya autentica esa escritura, por lo que no se hace otra lectura que duplicaría el pedido de huella. En iOS se verifica además con una lectura protegida, porque crear el valor puede no solicitar biometría. Solo después se elimina la copia anterior que no exigía autenticación.
- Al abrir, se solicita biometría automáticamente cuando termina el splash y la pantalla bloqueada está en primer plano. Solo la lectura autenticada habilita la sesión. Se hace un intento automático por ciclo de bloqueo: cancelar conserva el bloqueo sin volver a abrir el prompt en bucle; **Reintentar desbloqueo** permite intentarlo manualmente. **Ingresar con contraseña** borra la sesión local y vuelve al login normal, sin recuperar la contraseña del almacenamiento.
- Al pasar a segundo plano se oculta la información. Si pasó al menos un minuto, al volver hay que desbloquear de nuevo. Las pantallas ocultas no aceptan toques ni son accesibles al lector de pantalla; no se inician operaciones autenticadas mientras la app está bloqueada.
- Para desactivar se exige otra lectura autenticada antes de migrar a almacenamiento normal. Si cambia la biometría registrada o se invalida la clave, no se vuelve a una copia alternativa: se requiere iniciar sesión con contraseña y activar la opción de nuevo.
- **Android puede solicitar biometría también al escribir la sesión protegida**, incluidas las renovaciones de tokens. No se omiten estas comprobaciones ni se guarda un refresh alternativo sin protección. Cancelar una escritura después de rotar tokens puede exigir un nuevo login para no reutilizar credenciales consumidas.
- La biometría no amplía los 30 días del refresh ni reemplaza la autorización del backend. Desde una apertura en frío bloqueada, si se elige contraseña sin desbloquear, se borra la sesión local pero no se puede revocar remotamente un refresh al que todavía no se accedió; vence según el backend.

Esta función agrega `expo-local-authentication` y configuración nativa: requiere un **APK nuevo**, no una OTA para los APK anteriores. Probá activación, cancelación, apertura en frío, un minuto en segundo plano y cambios de huellas en un dispositivo físico con un build release. Expo Go y las pruebas unitarias no reproducen completamente la protección del Keystore/Keychain.

### Registrar entrada y salida

Cada tarjeta muestra **Registrar entrada** y **Registrar salida**. La entrada se habilita cuando `checkIn` es hoy y el estado es `RESERVED`; la salida, cuando `checkOut` es hoy y el estado es `CHECKED_IN`. Se usa la fecha local del dispositivo. Una estadía iniciada otro día puede registrar su salida hoy; no puede registrar salida sin entrada previa. El backend debe validar también la fecha, el estado y los permisos del usuario.

Se envía `POST /api/mobile/reservations/:id/check-in` o `POST /api/mobile/reservations/:id/check-out`, sin body y con el Bearer móvil. La ruta se resuelve junto al calendario para admitir tanto una URL base con `/api/mobile` como una base sin prefijo. Cualquier respuesta HTTP exitosa confirma la acción, incluso `204` sin contenido. Se bloquean solicitudes simultáneas, se actualiza el estado de la reserva y se vuelve a consultar el calendario. Un error no cambia el estado local y un `401` cierra la sesión. Estas acciones no están disponibles en modo demo.

## Distribución cerrada en Android (Expo EAS)

### Ícono y pantalla de inicio

`assets/icon.png` se usa como ícono de Android y favicon. Se eliminaron las referencias de configuración a los íconos adaptativos anteriores, que ya no existen. El splash nativo usa ese logo centrado sobre fondo azul oscuro. Android limita el splash del sistema a ese formato; inmediatamente después, `LaunchSplash` muestra `assets/splash.png` a pantalla completa con `cover` (puede recortar los bordes según la relación de aspecto), mientras se restauran la sesión y el tema. El diseño se mantiene visible al menos 700 ms después de cargar. Los originales no se modifican.

Los cambios de ícono o splash nativo requieren un nuevo APK; no se distribuyen por OTA. Probá el inicio real con un APK release: Expo Go no reproduce el splash nativo final.

El perfil `preview` de `eas.json` genera un APK release instalable sin Expo Go, Metro ni una computadora encendida. Usa el entorno EAS `production` y el canal de actualizaciones `production`. Tu `.env` local no se modifica y queda excluido de la subida mediante `.easignore`.

El entorno `production` del proyecto Expo contiene estas variables públicas, compartidas por builds y actualizaciones OTA:

```dotenv
EXPO_PUBLIC_DEMO_MODE=false
EXPO_PUBLIC_API_URL=https://app.posadaelnomada.com.ar/api/mobile
EXPO_PUBLIC_LOGIN_PATH=/auth/login
EXPO_PUBLIC_LOGIN_COMPANY_PATH=/auth/login/company
EXPO_PUBLIC_CALENDAR_PATH=/calendar
```

Para consultarlas, ejecutá `npx.cmd eas-cli@latest env:list production`. Se administran desde Expo o con `npx.cmd eas-cli@latest env:set production`. No publiques si faltan estas variables: las actualizaciones usan este entorno, no los valores de `.env` ni el campo `env` de un perfil de build.

- Identificador Android: `com.laixia.hotelmobile`. Conservalo en futuras versiones.
- EAS administra `versionCode` de forma remota y lo incrementa en cada build.
- Las variables `EXPO_PUBLIC_*` son públicas y se incorporan al APK; nunca agregues contraseñas ni claves privadas a `eas.json`.

Para generar un APK desde PowerShell:

```powershell
npx.cmd eas-cli@latest login
npm.cmd run build:android
```

Si el proyecto todavía no está vinculado a Expo, ejecutá `npx.cmd eas-cli@latest init` antes del build. En la primera compilación, aceptá que EAS genere la clave de firma de Android y guardala mediante el administrador de credenciales de EAS. Conservá siempre la misma clave para poder instalar nuevas versiones sobre la anterior.

Al finalizar, EAS entrega una página con enlace y QR para descargar el APK. Los usuarios deben autorizar la instalación desde su navegador o gestor de archivos. Instalá los nuevos APK sobre la versión existente, sin desinstalar, para conservar la sesión y las preferencias.

**Descarga por enlace:** mantené activado **Unauthenticated access to internal builds** en la configuración del proyecto en expo.dev para que cualquiera con el enlace pueda descargar sin cuenta Expo. No se publica en Google Play, pero el enlace y el APK pueden reenviarse: los permisos del backend y el login siguen protegiendo los datos.

### Actualizaciones automáticas con EAS Update

La app usa `expo-updates`, el canal `production` y `runtimeVersion.policy: fingerprint`. El APK anterior a esta configuración no puede recibir OTA: todos los usuarios deben instalar un APK nuevo una vez mediante `npm.cmd run build:android`.

Después de modificar pantallas, estilos, lógica JavaScript o assets compatibles, verificá y publicá:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run update:android -- --message "Descripción de los cambios"
```

El comando publica los cambios locales para Android en el canal `production`, con las variables del entorno EAS `production`. No basta con guardar archivos ni hacer un commit: es necesario ejecutar la publicación. No uses publicaciones sin `--environment production`, ni cambies el canal sin generar otro APK.

Al arrancar, la app busca actualizaciones y las descarga en segundo plano sin bloquear el uso. Una vez descargadas se aplican en el siguiente arranque en frío: para probar, abrí con conexión, esperá la descarga, cerrá completamente y volvé a abrir. No hay recargas forzadas mientras el usuario trabaja. Si no hay conexión, abre la versión ya instalada.

La política `fingerprint` calcula la compatibilidad nativa automáticamente. Cambios en dependencias nativas, SDK, permisos o configuración nativa requieren otro APK; una OTA con otra huella no se instala en el APK anterior. Conservá el identificador y la clave de firma de Android. Las OTA se prueban en el APK release, no en Expo Go.

## Estructura

```text
src/app/           Pantallas y navegación
src/context/       Sesión
src/data/          Respuesta demo
src/services/      Conexión a API
src/types/         Contrato de calendario
src/utils/         Fechas, estados y validación
tests/             Pruebas de calendario
```

## Verificaciones

```bash
npm run typecheck
npm run lint
npm test
npx expo-doctor
```

Las pruebas unitarias cubren fechas, semanas, índices, estados y validación. No sustituyen una prueba visual en un dispositivo ni una prueba contra el backend real.

### Dependencias

La auditoría inicial detecta advertencias moderadas transitivas en herramientas de Expo (`minimatch` vía `@expo/fingerprint`) y de lint. No se aplicó `npm audit fix --force`: la solución automática propone bajar Expo a SDK 52, incompatible con este proyecto. Revisar actualizaciones compatibles antes de publicar.
