# Mis Finanzas

App web de finanzas personales que se instala en el celular y la compu, en pesos y dólares.

## Qué hace (etapa 1)

- Anotar **gastos e ingresos** con concepto, categoría, fecha y moneda ($ o US$).
- **Categorías propias**: agregá las tuyas y ponele a cualquiera el logo que quieras (un emoji o una imagen). Desde el formulario ("+ Nueva categoría…") o en Ajustes → Editar categorías, donde también se les cambia el nombre (y a todo lo anotado con ellas) o se borran.
- **Saldo del mes** con todo pasado a pesos (o a dólares, desde Ajustes).
- **Presupuesto mensual**: un tope por categoría, con aviso al 80 % y al pasarte.
- **Resumen** del mes o del año: gastos por categoría (con promedio por mes y el detalle por concepto) e ingresos contra gastos, con vista de tabla.
- **Cotización del dólar**: intenta traerla de [DolarApi](https://dolarapi.com) (venta) y, si no puede, se carga a mano.
- **Tarjetas de crédito y débito**, todas las que quieras:
  - Cada gasto se anota con su medio de pago (efectivo o cuenta, o una tarjeta).
  - **Débito**: se descuenta del saldo al momento.
  - **Crédito**: la compra va al resumen según el día de cierre, y se descuenta del saldo cuando tocás **"Pagué el resumen"** (se puede pagar una parte). Compras en **cuotas** (hasta 36), cada una en su resumen.
  - Resumen en pesos y en dólares por separado, **límite disponible**, y aviso en Inicio 5 días antes del vencimiento y si venció.
  - El presupuesto y el gráfico por categoría cuentan lo que compraste el día de la compra, y de las compras en cuotas, la cuota que se cobra cada mes; el saldo cuenta la plata que salió.
- **Plan** (pestaña): ingresos fijos, deudas, metas de ahorro, gastos fijos y presupuesto.
  - **Ingresos fijos** (sueldo, beca): día de cobro, aviso "¿Ya cobraste?" y opción de anotarse solos.
  - **Dividir un gasto**: al anotar un gasto nuevo, marcar "Dividir con otras personas" y escribir los nombres. Cada parte queda en "Me deben".
  - **Deudas**: "Lo que debo" y "Me deben", con pagos parciales, vencimiento opcional con aviso y la opción de que el préstamo entre al saldo.
  - **Metas de ahorro** en pesos o dólares, con fecha opcional: muestra el avance y cuánto apartar por mes para llegar. "Apartar plata" lo descuenta del saldo; "Sacar" lo devuelve.
  - **Gastos fijos** (alquiler, UTE, celular, suscripciones) con día de vencimiento: aviso en Inicio 3 días antes y si venció, y "Anotar pago" con un toque (se puede corregir el monto). Los de monto fijo se pueden anotar solos el día del vencimiento.
- **Respaldo**: descargar y volver a cargar todos los datos en un archivo.
- Funciona sin conexión una vez abierta.

Sin cuenta, los datos se guardan **solo en el dispositivo** (en el navegador): descargá un respaldo cada tanto. Con cuenta de Google, se guardan en la nube (ver abajo).

## Cuentas y nube (etapa 2)

Con la nube activada, cada persona entra con su cuenta de Google y ve sus datos en todos sus dispositivos. Cada uno ve **solo lo suyo**: lo garantizan las reglas de `firestore.rules`.

- La primera vez que entrás en un dispositivo, lo que ya tenías anotado ahí se sube a tu cuenta.
- Si te quedás sin internet, seguís anotando y se sube solo cuando vuelve la conexión.
- Al salir de la cuenta, los datos se borran de ese dispositivo (siguen en la nube).
- Mientras `js/firebase-config.js` quede en `null`, la app funciona como en la etapa 1, todo en el dispositivo.

### Cómo crear el proyecto de Firebase (una sola vez, plan gratis)

1. Entrá a <https://console.firebase.google.com> con tu cuenta de Google → **Crear un proyecto** → nombre: `mis-finanzas`. Google Analytics no hace falta.
2. En la página del proyecto tocá el ícono **`</>`** (app web) → apodo `Mis Finanzas` → **Registrar app**. Te muestra un bloque `firebaseConfig = { ... }`: **copialo** (no es secreto).
3. Menú **Compilación → Authentication** → **Comenzar** → pestaña **Método de acceso** → **Google** → **Habilitar**, elegí tu correo de asistencia → **Guardar**.
4. En **Authentication → Configuración → Dominios autorizados** → **Agregar dominio** → `teofilo123herran-byte.github.io`.
5. Menú **Compilación → Firestore Database** → **Crear base de datos** → ubicación `southamerica-east1 (São Paulo)` → **modo de producción** → **Crear**.
6. En Firestore, pestaña **Reglas**: borrá lo que haya, pegá el contenido de `firestore.rules` y tocá **Publicar**.
7. Pegá el `firebaseConfig` en `js/firebase-config.js` en lugar de `null` (o pasáselo a Claude para que lo haga).

El plan gratis (Spark) alcanza de sobra para uso personal y de amigos: 50.000 lecturas y 20.000 escrituras por día, y 1 GB guardado.

## Etapas siguientes



## Cómo publicarla (GitHub Pages)

GitHub Pages gratis solo publica repositorios **públicos**. Los datos de cada persona no quedan en el repositorio, así que hacerlo público no expone la plata de nadie.

1. Settings → General → Danger Zone → **Change visibility** → **Make public**.
2. Settings → **Pages** → Source: **Deploy from a branch** → Branch: **main** y **/ (root)** → **Save**.
3. En un par de minutos queda en `https://<tu-usuario>.github.io/finanzas/`.

## Cómo instalarla

- **Android (Chrome):** abrir el link → menú ⋮ → **Instalar app** (o "Agregar a la pantalla de inicio").
- **iPhone (Safari):** abrir el link → botón Compartir → **Agregar a inicio**.
- **Compu (Chrome o Edge):** el ícono de instalar en la barra de direcciones.

## Estructura

- `index.html`: la página.
- `css/app.css`: estilos (modo claro y oscuro).
- `js/app.js`: la lógica de la app; los datos se guardan en `localStorage` con la clave `finanzas.v1`.
- `js/nube.js`: cuenta de Google y sincronización con Firestore (`usuarios/{uid}` y `usuarios/{uid}/movimientos`).
- `js/firebase-config.js`: la configuración del proyecto de Firebase.
- `firestore.rules`: reglas de seguridad (cada persona solo accede a lo suyo).
- `sw.js` y `manifest.webmanifest`: lo que permite instalarla y abrirla sin conexión.
- `img/`: íconos.
