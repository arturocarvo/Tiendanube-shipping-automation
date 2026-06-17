# E-commerce Shipping Label Generator & Tienda Nube API Integration

Este repositorio contiene un desarrollo basado en **Google Apps Script (JavaScript)** y **HTML5 (Bootstrap)** que actúa como un puente intermedio (middleware) para optimizar el proceso de despacho logístico de una tienda online. El sistema consume la API de Tienda Nube para extraer datos de órdenes empaquetadas, permite previsualizarlos en un panel web interactivo y genera de forma automática un lote unificado de etiquetas en formato **PDF** para su impresión directa.

## Flujo Técnico del Sistema
1. **Petición Web (doGet):** El sistema recibe parámetros con los IDs de las órdenes a procesar.
2. **Consumo REST API:** Conexión mediante HTTP Bearer Tokens a la API de Tienda Nube para recolectar los datos duros de cada cliente (Nombre, DNI, dirección sanitizada y SKUs comprados).
3. **Consola de Confirmación (UI):** Renderiza una interfaz web con Bootstrap donde el operario valida visualmente los pedidos seleccionados.
4. **Automatización de Documentos:** Manipula dinámicamente un template maestro mediante `DocumentApp`, inyectando los datos correspondientes en los marcadores (tags como `{{Direccion}}` o `{{SKU}}`).
5. **Compilación PDF:** Transforma el resultado en un archivo binario codificado en Base64 que se descarga automáticamente en el navegador listo para mandar a la impresora.

## Tecnologías Utilizadas
* **Backend:** JavaScript (Google Apps Script Engine)
* **Frontend:** HTML5, CSS3, Bootstrap 5 & Bootstrap Icons
* **Integraciones:** REST API, JSON Parsing, HTTP Client (`UrlFetchApp`), Base64 Encoding.

## Seguridad
*Nota: El código fuente expuesto ha sido sanitizado. Se han removido tokens de autenticación reales, claves de desarrollo e identificadores de carpetas privadas de la empresa.*
