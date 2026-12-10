# Mis Finanzas

App web de finanzas personales que se instala en el celular y la compu, en pesos y dólares.

## Qué hace (etapa 1)

- Anotar **gastos e ingresos** con categoría, fecha, nota y moneda ($ o US$).
- **Saldo del mes** con todo pasado a pesos (o a dólares, desde Ajustes).
- **Presupuesto mensual**: un tope por categoría, con aviso al 80 % y al pasarte.
- **Resumen**: gastos del mes por categoría e ingresos contra gastos de los últimos 6 meses, con vista de tabla.
- **Cotización del dólar**: intenta traerla de [DolarApi](https://dolarapi.com) (venta) y, si no puede, se carga a mano.
- **Respaldo**: descargar y volver a cargar todos los datos en un archivo.
- Funciona sin conexión una vez abierta.

Por ahora los datos se guardan **solo en el dispositivo** (en el navegador). Si borrás los datos del navegador, se pierden: descargá un respaldo cada tanto.

## Etapas siguientes

2. **Cuentas y nube (Firebase de Google):** entrar con Google y ver los mismos datos en el celular y la compu.
3. **Metas de ahorro, gastos fijos** con aviso antes del vencimiento, y **tarjeta de crédito** (cuotas y cierre).
4. **Gastos compartidos:** dividir gastos con otras personas y ver quién le debe a quién.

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
- `js/app.js`: toda la lógica; los datos se guardan en `localStorage` con la clave `finanzas.v1`.
- `sw.js` y `manifest.webmanifest`: lo que permite instalarla y abrirla sin conexión.
- `img/`: íconos.
