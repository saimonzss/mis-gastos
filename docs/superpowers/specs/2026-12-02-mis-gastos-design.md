# Mis Gastos: diseño

## Objetivo

Una app para que la mamá del usuario anote sus gastos personales desde su Samsung Galaxy S24. Tiene que ser tan fácil que no vuelva al papel.

**Problema que resuelve:** hoy anota algunos gastos en un Excel y otros en papel. Es una persona grande, se marea y se le mezclan las cosas. Necesita **un solo lugar** donde anotar, con pocas decisiones por pantalla.

**Criterio de éxito:** usa la app en lugar del papel y del Excel. Anotar un gasto le lleva pocos toques, y puede revisar cuánto gastó en el mes y en los meses anteriores.

**Anti-objetivo (sería un fracaso aunque funcione):** una app con menús escondidos, términos de finanzas, letra chica o pantallas cargadas. Si le resulta complicada, vuelve al papel.

## Contexto del usuario

- Usuaria única: la mamá del usuario. Se maneja bien con el celular, pero necesita que todo sea intuitivo.
- El usuario (su hijo) define funciones y diseño, y le instala la app. No sabe programar; Claude construye.
- Dispositivo: Samsung Galaxy S24 (Android, Chrome).
- Moneda principal: pesos argentinos. Algunos gastos, sobre todo suscripciones, se pagan en dólares.
- Referencia visual aprobada: `docs/maqueta.html` (maqueta interactiva, versión 4). La app real reproduce sus pantallas, textos y comportamiento.

## Alcance de la primera versión

### 1. Inicio

- Arriba: el mes actual y un saludo ("Hola").
- Tarjeta con **"Gastaste este mes"** y el total en pesos. Si hubo gastos en dólares ese mes, debajo dice "En dólares" con el total en US$.
- Botón grande **"+ Anotar un gasto"**.
- Tarjeta **"Últimos gastos"** con los 4 más recientes del mes actual, según la fecha del gasto.
- Botón **"Ver todo el mes"**, que lleva a la pantalla Mes.

### 2. Anotar un gasto (en pasos, una decisión por pantalla)

1. **"¿En qué gastaste?"**: lista con una categoría por renglón: Supermercado, Suscripciones, Salidas, Otros.
2. Solo para **Suscripciones** y **Otros**, un paso de texto obligatorio:
   - Suscripciones: "¿Qué suscripción es?" (por ejemplo Netflix, Google, Spotify).
   - Otros: "¿Qué fue?" (por ejemplo farmacia, regalo, arreglo).
   - Debajo del campo aparecen botones con nombres ya usados en esa categoría y, para suscripciones, algunas comunes (Netflix, Google, Spotify, YouTube), hasta 6 en total. Tocar uno equivale a escribirlo y avanzar.
   - "Siguiente" queda deshabilitado mientras el campo esté vacío. Máximo 40 caracteres.
3. **"¿Cuánto gastaste?"**:
   - Selector **Pesos / Dólares**. Siempre arranca en Pesos, salvo por la precarga descrita abajo.
   - Teclado numérico propio con botones grandes. No usa el teclado del sistema.
   - En pesos: dígitos, "Borrar" y "000", sin decimales.
   - En dólares: dígitos, "Borrar" y "," para centavos, con hasta 2 decimales.
   - Hasta 8 dígitos. Al pasar de dólares a pesos se descartan los decimales.
   - **Precarga:** si el nombre de Suscripción u Otros coincide (sin distinguir mayúsculas) con un gasto anterior de esa categoría, de cualquier mes, se completan el monto y la moneda del más reciente, con el aviso "Igual que la última vez. Si cambió, borralo y escribí el nuevo."
   - Debajo del monto, la **fecha**: "Fecha: Hoy" con un botón "Cambiar" (ver "Elegir la fecha").
   - "Guardar" queda deshabilitado mientras el monto sea 0.
4. Al guardar se vuelve al Inicio con el aviso **"Gasto guardado · Deshacer"** durante 6 segundos. Si la fecha elegida es de otro mes, el aviso lo dice: "Gasto guardado en octubre · Deshacer". Deshacer elimina ese gasto.

- En cada paso hay un botón de volver ("Volver" o "Cambiar") que no pierde lo ya elegido de los pasos anteriores.

#### Elegir la fecha

- Por defecto, la fecha es **hoy**. Quien no la toca anota igual que en la maqueta, sin pasos extra.
- "Cambiar" abre una pantalla **"¿Qué día fue?"** con tres opciones grandes: **Hoy**, **Ayer** y **Otro día**.
- **Otro día** muestra un calendario de un mes con días grandes, flechas para ir a meses anteriores y el día elegido resaltado. No se pueden elegir fechas futuras.
- Al elegir, se vuelve a la pantalla del monto sin perder lo escrito. La fecha se muestra como "Fecha: Ayer" o "Fecha: 12 de noviembre".
- La precarga del monto no cambia la fecha.

### 3. Mes

- Arriba, el nombre del mes con **flechas grandes** a los costados para ir al mes anterior o al siguiente. La flecha izquierda se deshabilita en el mes más antiguo con gastos; la derecha, en el mes actual.
- Tarjeta de total del mes (pesos y, si hay, dólares).
- **"En qué se fue, en pesos"**: barras por categoría, de mayor a menor. Si hay gastos en dólares, otra tarjeta igual en dólares. Pesos y dólares **nunca se convierten ni se suman entre sí**.
- **"Todos los gastos de [mes]"**: lista completa, ordenada por la fecha del gasto, del más reciente al más viejo. Si dos gastos tienen la misma fecha, va primero el último anotado.
- **"Todos los meses"**: lista de todos los meses con gastos más el actual, cada uno con su total en pesos y en dólares. Tocar uno lo abre. Los meses muestran el año ("Octubre 2025"), porque el historial importado del Excel puede abarcar varios años. Los meses sin gastos se saltean al navegar con las flechas.
- Al entrar a Mes desde el menú inferior siempre se muestra el mes actual.

### 4. Lista de gastos (Inicio y Mes)

- Cada renglón muestra el ícono de la categoría en un círculo de color, el título, la fecha corta ("Hoy", "Ayer", "14 nov") y el monto a la derecha. Los montos en dólares se ven en verde con el prefijo "US$".
- Título: para Supermercado y Salidas, el nombre de la categoría. Para Suscripciones y Otros, el texto escrito, con debajo "Suscripción · fecha" u "Otros · fecha".
- **Borrar:** tocar un gasto muestra "Borrar este gasto". Al tocarlo pide confirmar con "Sí, borrar" o "No, dejarlo". Se pueden borrar gastos de cualquier mes.

### 5. Copia de seguridad

- **"Guardar una copia"** genera un archivo con todos los datos y abre el menú de compartir de Android, para mandarlo por WhatsApp o guardarlo en Google Drive. Si el navegador no permite compartir archivos, el archivo se descarga.
- **"Recuperar una copia"** permite elegir un archivo de copia, lo valida y pide confirmación antes de reemplazar los datos actuales. Si el archivo es inválido, lo rechaza sin tocar nada.
- Se muestra cuándo se hizo la última copia.
- **Recordatorio:** si pasaron 30 días desde la última copia, o nunca se hizo una y hay gastos, el Inicio muestra un aviso que lleva a esta pantalla.

### 6. Historial del Excel (carga por única vez)

Hoy tiene todos sus gastos en un Excel. Si no puede consultar un gasto anterior a la app, probablemente vuelva al Excel. Por eso su historial se pasa a la app una sola vez, al instalarla.

- **No hay pantalla nueva en la app.** Claude convierte el Excel en un **archivo de copia** de la app, con el mismo formato que "Guardar una copia". En el S24 se carga con **"Recuperar una copia"**.
- La conversión la hace un script del repositorio que lee el Excel y genera el archivo. El usuario sube el Excel a la sesión. Primero se revisa el archivo y se acuerda con el usuario cómo pasar cada columna:
  - qué columna es la fecha, el monto y la descripción;
  - cómo se detectan los dólares;
  - qué gastos van a Supermercado, Suscripciones o Salidas.
- Lo que no encaje claro en una categoría va a **Otros**, con la descripción del Excel como texto, para que nunca se pierda qué fue.
- Antes de generar el archivo, el script muestra un resumen por mes (cantidad de gastos y totales en pesos y dólares) para compararlo con el Excel. Las filas que no pueda leer se listan aparte en lugar de descartarse en silencio.
- **Privacidad:** el Excel y el archivo generado **nunca se suben al repositorio**, que es público. Quedan en la sesión y se le entregan al usuario. El `.gitignore` excluye los archivos `.xlsx`, `.xls`, `.csv` y de copia.
- Los gastos anotados en papel quedan afuera, salvo que se pasen antes al Excel.

### Menú inferior

Tres botones con ícono y texto: **Inicio**, **Mes** y **Copia**.

### Fuera de alcance (por ahora)

- Ingresos (jubilación, sueldo), presupuestos, deudas, cuotas y tarjetas.
- Editar un gasto: para corregir, se borra y se vuelve a anotar.
- Agregar, renombrar o quitar categorías desde la app.
- Conversión entre pesos y dólares.
- Cuentas de usuario, sincronización en la nube, uso por varias personas.
- Búsqueda de gastos.
- Importar desde la app. La carga del Excel es por única vez y la hace Claude.
- Cambiar la fecha de un gasto ya guardado: se borra y se vuelve a anotar.

## Diseño visual

- Se sigue la maqueta aprobada: tarjetas blancas sobre fondo gris claro, todo alineado a la izquierda, mucho aire entre bloques.
- Tipografía **Roboto**, la familia de Android, con solo dos grosores: normal y medio. Sin títulos en mayúsculas.
- Texto base de 18 a 20 px, totales de 44 px o más, botones de al menos 60 px de alto y botones principales con forma de píldora.
- Colores por categoría (Supermercado verde, Suscripciones violeta, Salidas naranja, Otros gris) y verde para los montos en dólares.
- Modo oscuro automático si el celular lo tiene activado (ya definido en la maqueta).
- Textos en castellano rioplatense y lenguaje de todos los días: "Gastaste", "Anotar un gasto", "Borrar este gasto".

## Arquitectura

**Web app instalable (PWA)** con HTML, CSS y JavaScript simples, sin frameworks. Es la misma base que el proyecto `gym-log`, reutilizando su estructura y su enfoque de copia de seguridad.

- **Datos:** se guardan en el propio celular (`localStorage`). La app pide almacenamiento persistente (`navigator.storage.persist()`).
- **Sin conexión:** un service worker guarda la app en el teléfono, así funciona sin internet después de la primera carga. La fuente Roboto se incluye en el proyecto, sin depender de Google Fonts, para que se vea igual sin conexión.
- **Instalación:** desde Chrome en el S24, con "Instalar app" o "Agregar a la pantalla de inicio". Queda con ícono propio y abre a pantalla completa.
- **Hosting:** GitHub Pages en el repositorio `saimonzss/mis-gastos`.
- **Actualizaciones:** al publicar una versión nueva, la app se actualiza sola la próxima vez que se abre con conexión, sin perder datos.

### Unidades internas

- **Almacenamiento:** lee y escribe los datos. Es lo único que toca el almacenamiento del navegador.
- **Lógica:** totales por mes y moneda, sumas por categoría, lista de meses, precarga por nombre, sugerencias, validación y armado del monto tecleado. No sabe nada de pantallas, así que se puede probar sola.
- **Copia de seguridad:** exportar, validar y restaurar.
- **Pantallas:** Inicio, Anotar, Mes y Copia.

### Modelo de datos

- **Gasto:** id, fecha completa (año-mes-día), momento en que se anotó (para ordenar los del mismo día), categoría (`super`, `subs`, `sal` u `otr`), monto, moneda (`ARS` o `USD`) y nota (obligatoria para `subs` y `otr`).
- Los montos en dólares se guardan en centavos enteros y los pesos como enteros, para evitar errores de redondeo.
- **Datos de la app:** versión del formato, lista de gastos y fecha de la última copia.
- Las categorías son fijas en el código.
- El mes de cada gasto se deduce de su fecha. "Hoy" y el mes actual se calculan con la fecha real del celular.

## Manejo de errores

- Si guardar falla (almacenamiento lleno o bloqueado), la app avisa de forma visible y ofrece hacer una copia, en lugar de fallar en silencio.
- Restaurar una copia inválida no toca los datos actuales.
- Restaurar siempre pide confirmación antes de reemplazar.

## Pruebas

- Pruebas automáticas de la lógica: totales por mes y moneda, sin mezclar pesos con dólares; sumas por categoría; meses con gastos; precarga por nombre sin distinguir mayúsculas y desde meses anteriores; armado del monto con "000", coma y límites de dígitos y decimales.
- Prueba de exportar y restaurar ida y vuelta sin pérdida de datos, incluidos el rechazo de archivos inválidos y el paso de mes de diciembre a enero.
- Lógica de fechas: no se permiten fechas futuras, "Ayer" el primer día del mes cae en el mes anterior, se ordena por fecha del gasto y se navega entre meses de distintos años.
- Conversión del Excel: pruebas con un Excel de ejemplo armado a mano, con fechas, montos, dólares, filas vacías y filas ilegibles. El Excel real nunca se usa en las pruebas del repositorio.
- Pruebas de interfaz con Playwright, como en `gym-log`: anotar en cada categoría, deshacer, borrar, navegar meses, uso sin conexión.
- Verificación manual en el S24: instalación, guardado después de cerrar y reabrir, uso sin conexión y compartir la copia por WhatsApp.

## Enfoques considerados

- **A. Web app instalable (PWA), elegida.** Es lo más rápido de armar y corregir, no requiere Play Store y reutiliza la base de `gym-log`. El riesgo es perder los datos si se borran los datos del navegador, y se mitiga con la copia de seguridad y su recordatorio.
- **B. App Android nativa (APK).** Se siente más sólida, pero hay que instalarla a mano y cada cambio es más lento. Es demasiado trabajo para lo que necesita.
- **C. Conectada a Google Sheets.** Tiene la planilla a la vista, pero requiere cuenta, permisos y conexión, y es más fácil que se le complique a la usuaria.

## Decisiones tomadas por Claude (a revisar por el usuario)

- PWA como plataforma (el usuario la aceptó).
- Pesos y dólares por separado, sin conversión.
- Precarga de monto y moneda por nombre en Suscripciones y Otros.
- Categoría "Otros" con texto obligatorio, a pedido del usuario. Suscripciones con nombre obligatorio, a pedido del usuario.
- Recordatorio de copia cada 30 días.
- Fecha elegible con Hoy, Ayer y un calendario, a pedido del usuario. El diseño de la pantalla es de Claude.
- Historial del Excel cargado como archivo de copia, sin pantalla de importación en la app, a pedido del usuario. El mecanismo es de Claude.

## Queda a criterio del constructor

- Organización de archivos y nombres internos, siguiendo `gym-log`.
- Formato exacto del archivo de copia (JSON con versión).
- Íconos de la app y pantalla de carga.
