# FichaSpa v1

Expediente clínico offline para iPad — Just Qi Studio & Wellness Center.
App nueva desde cero; la v2 (raíz del repo) queda intacta como referencia.

## Archivos
- `index.html` — estructura y navegación
- `app.js` — lógica (IndexedDB, pacientes, visitas, consentimiento, firmas, fotos, PDF, respaldo)
- `data.js` — catálogo (32 procedimientos) y campos de los formularios; se edita aquí o desde la pantalla Catálogo
- `styles.css`, `sw.js` (funciona sin internet), `manifest.webmanifest`, íconos

## Publicar e instalar
1. Subir la carpeta `v1/` al repo y activar GitHub Pages (Settings → Pages → rama `main`, carpeta raíz).
2. En el iPad, abrir `https://roaro-justo.github.io/fichaspa/v1/` en Safari → Compartir → **Agregar a pantalla de inicio**.
3. Abrir siempre desde el ícono. Después de la primera carga funciona sin internet.

Al publicar una nueva versión, cambiar `CACHE` en `sw.js` por un nombre que no se haya usado (v1: `fichaspa-v1-1`, v1.1: `fichaspa-v1.1`) para que el iPad la descargue.

## Flujo
Pacientes → Nuevo paciente (datos + historial) → Nueva visita → elegir procedimiento →
1 Procedimiento · 2 Evaluación cutánea · 3 Consentimiento + firmas · 4 Fotos · 5 Seguimiento → PDF/Imprimir.

## Reglas implementadas
- Todo es local (IndexedDB); solo el respaldo usa internet.
- Un consentimiento por visita; al firmarse queda cerrado y no se puede editar.
- Sin autorización registrada no se pueden tomar fotos; con "no autoriza" tampoco.
  "Compartir para redes" solo aparece con autorización de redes.
- No se borra nada: los procedimientos se desactivan y las fotos se ocultan (siguen en el respaldo).
- Importar agrega y actualiza registros, nunca borra ni sobrescribe consentimientos firmados.

## Respaldo a Google Drive
Respaldo → "Respaldar ahora" genera un `.json` con datos, firmas y fotos y abre el menú Compartir
del iPad → elegir Drive. Para restaurar: Respaldo → "Elegir archivo de respaldo".
La subida directa a Drive (sin menú Compartir) requiere crear un ID de cliente OAuth de Google; queda para v1.1.

## v1.1 — textos legales reales
Textos del formato de la clínica (Consentimiento Informado para Tratamientos Estéticos + Ficha Clínica Facial), en `data.js`:
declaración (V), riesgos de inyectables para consentimiento completo, casillas de efectos/riesgos excepcionales para
consentimiento básico (III), cuidados post con tiempos editables (IV), autorización de imágenes exacta (VI),
condiciones preexistentes de la ficha facial y encabezado de la clínica con correo.
Compatibilidad: los consentimientos firmados guardan el texto con el que se firmaron; los firmados en v1 siguen mostrando
los textos de v1 (`LEGADO` en `data.js`). Las opciones de historial que ya se quitaron siguen visibles si estaban marcadas.
