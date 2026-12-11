# NexCoach — Puesta en marcha (nube + Mercado Pago)

Sin claves de Firebase la app funciona en **modo demo** (todo se guarda en el
navegador). Para usarla en serio con alumnos reales hacen falta estos pasos.

## 1. Firebase

1. Crear un proyecto en <https://console.firebase.google.com> y pasarlo al
   **plan Blaze** (pago por uso; las funciones del servidor lo exigen. Con
   pocos alumnos el costo es prácticamente cero).
2. Activar **Authentication → Correo/contraseña**, **Firestore** y **Storage**.
3. Registrar una app web y copiar las claves en `.env` (ver `.env.example`):
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
   `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`,
   `VITE_FIREBASE_APP_ID`.
4. Publicar reglas y funciones:
   ```bash
   npx firebase-tools deploy --only firestore:rules,storage,functions
   ```

## 2. Mercado Pago (botón "Conectar Mercado Pago")

El profe conecta **su propia cuenta** desde *Configuración*; los cobros van
directo a esa cuenta. La app nunca ve su contraseña ni guarda su token en el
teléfono (queda en el servidor, en `coachSecrets`, inaccesible desde la app).

1. Entrar a <https://www.mercadopago.com.ar/developers/panel/app> y crear una
   aplicación (producto: *Pagos online / Checkout Pro*).
2. En la aplicación, en **Configuración avanzada → URLs de redireccionamiento**,
   agregar:
   ```
   https://southamerica-east1-<ID-DEL-PROYECTO>.cloudfunctions.net/mpOAuthCallback
   ```
   y activar **PKCE** (la app lo usa por defecto).
3. En **Webhooks** configurar la URL
   `https://southamerica-east1-<ID-DEL-PROYECTO>.cloudfunctions.net/mpWebhook`
   con el evento *Pagos*, y copiar la **clave secreta** que genera.
4. Cargar los datos en Firebase:
   ```bash
   # functions/.env  (no es secreto)
   APP_URL=https://<dominio-de-la-app>
   MP_CLIENT_ID=<Client ID / App ID de la aplicación>
   MP_PKCE=true

   # secretos (los pide por consola)
   npx firebase-tools functions:secrets:set MP_CLIENT_SECRET
   npx firebase-tools functions:secrets:set MP_WEBHOOK_SECRET
   ```
5. Volver a publicar las funciones y, en la app, *Configuración → Conectar
   Mercado Pago*.

El token del profe dura 180 días; el servidor lo renueva solo todas las noches.

## 3. Bloqueo por cuota impaga

- Se configura en *Configuración → Bloqueo por falta de pago* (activado y con
  días de gracia; por defecto 5).
- Todas las noches (03:00, hora Argentina) el servidor genera las cuotas del mes
  y recalcula quién queda bloqueado, aunque nadie abra la app.
- Al acreditarse el pago (Mercado Pago o carga manual) el alumno se desbloquea
  al instante.
- Desde *Usuarios y accesos* el profe puede forzar "Habilitar siempre" o
  "Bloquear" a un alumno, y desactivar su cuenta.
- El alumno bloqueado solo ve *Mi Cuota* y *Mi Perfil*; las reglas del servidor
  le impiden leer rutinas y videos aunque modifique la app.

## 4. Notificaciones

- Las notificaciones aparecen siempre en la campanita de la app. Para que lleguen también al celular con la app cerrada:
  - **Web / PWA:** Firebase Console → Cloud Messaging → *Certificados push web* → generar par de claves y cargar la clave pública en `VITE_FIREBASE_VAPID_KEY` (también en Vercel).
  - **APK Android:** ver `docs/GOOGLE_PLAY.md` (archivo `google-services.json` y `VITE_ANDROID_PUSH=1`).
- Cada persona las activa desde la campanita → "Activar notificaciones en este dispositivo".
- El servidor avisa solo: cuota que vence en 3 días, el día del vencimiento y al día siguiente (10:00 hs), rutina nueva, video corregido, video nuevo para corregir, mensajes, y un resumen de morosos para el profe.

## 5. Ayudantes

En *Usuarios y accesos → Ayudantes* el profe genera un código. El ayudante crea su cuenta eligiendo "Ayudante". Ve alumnos, rutinas, seguimiento, mensajes y clases; nunca cuotas, caja ni configuración. El profe lo puede desactivar cuando quiera.

## 6. Errores de la app

Si la app falla en el celular de alguien, se guarda un reporte en la colección `errorReports` de Firestore (solo se lee desde la consola de Firebase).

## 7. Revisión automática (GitHub Actions)

`.github/workflows/ci.yml` corre en cada cambio: revisión de código (`npm run lint`), build, pruebas del servidor y de las reglas de seguridad.

## 8. Pruebas automáticas

```bash
npm test --prefix functions      # lógica de pagos, bloqueo y OAuth
npx firebase-tools emulators:exec --only firestore "node --test tests/"   # reglas
```

Android: ver `ANDROID.md`.
