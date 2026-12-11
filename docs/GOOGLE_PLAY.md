# Publicar NexCoach en Google Play

## 1. Lo que hace falta

- Cuenta de desarrollador de Google Play (pago único de USD 25) a nombre de Litoral.dev o del cliente.
  Las cuentas personales nuevas tienen que hacer una **prueba cerrada con al menos 12 testers durante 14 días** antes de poder publicar.
- El archivo **.aab** firmado: `npm run android:aab` → `android/app/build/outputs/bundle/release/app-release.aab`.
  Se firma con la misma clave del APK (`firma-NO-COMPARTIR`). Activar "Play App Signing" y subir esa clave como clave de carga.
- URL pública de la política de privacidad: `https://<dominio-de-la-app>/privacidad.html` (ya está en la app).
  Antes de publicar, completar en `public/privacidad.html` y `public/terminos.html` lo marcado en amarillo (nombre del responsable y email).
- Íconos: `public/icons/icon-512.png` (ícono de la ficha) y un gráfico destacado de 1024×500.
- Capturas: al menos 2 de celular (1080×1920 o similar). Se pueden sacar del modo demo.

## 2. Textos de la ficha

**Nombre:** NexCoach — Entrenamiento personal

**Descripción breve (80 caracteres):**
Tu rutina, tu progreso y tu cuota con tu profe, todo en una app.

**Descripción completa:**

NexCoach es la app de tu entrenador personal. Tu profe te arma la rutina y vos la seguís desde el celular, aunque no tengas señal en el gimnasio.

• Entrenar hoy: los ejercicios del día con videos de técnica, cronómetro de descanso y la carga que usaste la última vez, con una sugerencia para progresar.
• Tu progreso: medidas, fuerza, fotos de antes y después, y un calendario con los días que entrenaste.
• Hábitos: agua, proteína, sueño, pasos y fotos de tus comidas.
• Corrección de técnica: mandale un video a tu profe y recibí su devolución.
• Mensajes con tu profe y avisos de rutina nueva, correcciones y vencimientos.
• Clases grupales: reservá tu lugar.
• Tu cuota: pagala con Mercado Pago o por transferencia.

Para profes: alumnos, rutinas y plantillas, biblioteca de ejercicios y videos propios, cobros con Mercado Pago, bloqueo automático por falta de pago, panel de caja, exportación a Excel, ayudantes y una app con tu propia marca y colores.

Para usar la app necesitás un código de invitación de tu profe.

**Categoría:** Salud y bienestar · **Contacto:** email de Litoral.dev

## 3. Formulario "Seguridad de los datos" (Data safety)

| Pregunta | Respuesta |
|---|---|
| ¿Recopila o comparte datos? | Recopila. **No comparte** con terceros (Firebase y Mercado Pago son proveedores de servicio). |
| ¿Datos cifrados en tránsito? | Sí |
| ¿El usuario puede pedir que se borren? | Sí (pidiéndole al profe o por email) |
| Información personal | Nombre, email, teléfono — funcionalidad de la app, gestión de la cuenta |
| Salud y actividad física | Información de salud y de actividad física — funcionalidad de la app |
| Fotos y videos | Fotos y videos — funcionalidad de la app (opcional) |
| Mensajes | Otros mensajes en la app — funcionalidad de la app |
| Información financiera | Historial de compras (cuotas) — funcionalidad de la app. Los datos de pago los procesa Mercado Pago. |
| Info y rendimiento de la app | Registros de fallos — análisis |
| Identificadores del dispositivo | Token de notificaciones — funcionalidad de la app |

**Público objetivo:** mayores de 18 (o menores con autorización; elegir 18+ en la ficha).
**Anuncios:** no tiene. **Acceso a la app para revisión:** cargar en Play Console un usuario profe y uno alumno de prueba (con el modo demo también se puede ver la app sin cuenta).

## 4. Notificaciones push en Android

1. En Firebase Console → Configuración del proyecto → agregar app Android con el paquete `com.litoraldev.nexcoach`.
2. Descargar `google-services.json` y copiarlo en `android/app/` (no se sube a git).
3. Compilar con `VITE_ANDROID_PUSH=1 npm run android:aab` (o `android:apk`).

## 5. Actualizaciones

Cada versión nueva sube `versionCode` y `versionName` en `android/app/build.gradle` (y `version` en `package.json`).
