# Mis Gastos

App para anotar gastos personales desde el celular (pensada para un Samsung Galaxy S24). Anotás en qué gastaste, cuánto (en pesos o dólares) y qué día, y podés ver cuánto gastaste en el mes y en los meses anteriores. Funciona sin internet y los datos se guardan solo en el teléfono.

Link de la app: **https://saimonzss.github.io/mis-gastos/**

## Instalar en el S24

1. Abrí el link de arriba en **Chrome**, en el celular.
2. Tocá el menú **⋮** (arriba a la derecha) y elegí **"Instalar app"**. Si no aparece, elegí **"Agregar a la pantalla de inicio"** y después **"Instalar"**.
3. Aparece el ícono azul con el **$** en la pantalla de inicio. **Abrila siempre desde ese ícono**, no desde Chrome.
4. Abrila una vez con internet. Desde ahí funciona también sin conexión.

## Copia de seguridad

Los gastos viven solo en el teléfono. En **Copia → Guardar una copia** se genera un archivo que se puede mandar por WhatsApp o guardar en Google Drive. Si se cambia o se rompe el celular, se instala la app de nuevo y se usa **Recuperar una copia** con ese archivo. La app recuerda hacer una copia una vez al mes.

**Importante:** no borres los datos de Chrome ni "Borrar datos" de la app en Ajustes sin tener una copia guardada.

## Pasar el historial del Excel (una sola vez)

Se hace **antes** de empezar a anotar en el celular, porque recuperar una copia reemplaza lo que haya.

1. Armar un `config.json` dentro de la carpeta `import/` con las columnas del Excel y las reglas de categorías (ver `scripts/excel-import.js`).
2. Correr:

   ```bash
   node scripts/import-excel.mjs import/gastos.xlsx import/config.json
   ```

3. Revisar el resumen por mes y las filas que no se pudieron pasar.
4. Mandar `import/mis-gastos-copia-historial.json` al celular y cargarlo en **Copia → Recuperar una copia**.

El Excel, la configuración y el archivo generado **nunca se suben al repositorio** (el `.gitignore` los excluye): tienen datos personales.

## Desarrollo

```bash
npm install           # solo hace falta para el script del Excel
npm test              # pruebas de la lógica
npm run test:e2e      # pruebas de interfaz (Playwright)
python3 -m http.server 8000   # servir la app en http://localhost:8000
```

- Al publicar una versión nueva, subí `VERSION` en `sw.js` para que el celular descargue los archivos nuevos. Si agregás archivos a `src/`, `icons/` o `fonts/`, agregalos también a `FILES` en `sw.js` (un test lo verifica).
- `docs/maqueta.html` es la maqueta aprobada; `docs/superpowers/` tiene el diseño y el plan.
- Tipografía Roboto incluida en `fonts/` (licencia Apache 2.0).
