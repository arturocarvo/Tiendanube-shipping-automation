// CONFIGURACIÓN DEL ENTORNO (Credenciales sanitizadas para tu portfolio)
const STORE_ID = 'PROPIEDAD_PROTEGIDA'; 
const ACCESS_TOKEN = 'TOKEN_SOPORTE_OAUTH'; 
const TEMPLATE_ID = 'ID_PLANTILLA_DRIVE';

/**
 * FUNCIÓN DE ENTRADA WEB: Renderiza la interfaz de confirmación de etiquetas.
 */
function doGet(e) {
  try {
    let listaIds = e.parameters['id[]'] || e.parameters['id'] || e.parameters['ids'] || [];
    
    if (listaIds.length === 0 || !listaIds[0]) {
      return HtmlService.createTemplateFromFile('ConfirmarEtiquetas')
        .evaluate()
        .setTitle("Panel Operativo - Generador de Etiquetas")
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    }

    let plantilla = HtmlService.createTemplateFromFile('ConfirmarEtiquetas');
    plantilla.infoIds = JSON.stringify(listaIds); 
    
    return plantilla.evaluate()
      .setTitle("Confirmar Impresión")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');

  } catch (err) {
    return HtmlService.createHtmlOutput(`<h2>❌ Error en el puente intermedio: ${err.message}</h2>`);
  }
}

/**
 * RASTREADOR DE DNI: Busca de forma segura la identificación del cliente en la orden.
 */
function rastrearDniSeguro(p) {
  let dniCrudo = p.customer?.identification || 
                 p.shipping_address?.identification || 
                 p.billing_address?.identification ||
                 p.customer?.extra_identification ||
                 p.shipping_address?.extra_identification ||
                 "";
                 
  if (typeof dniCrudo === 'object' && dniCrudo !== null) {
    dniCrudo = dniCrudo.number || dniCrudo.id || JSON.stringify(dniCrudo);
  }
  
  let dniString = String(dniCrudo).trim();
  return (dniString && dniString !== "null" && dniString !== "[object Object]") ? dniString : "S/D";
}

/**
 * EXTRACCIÓN FILTRADA DE LOCALIDAD / BARRIO
 */
function extraerBarrioDirecto(p) {
  let barrio = p.shipping_address?.locality || p.billing_address?.locality || "";
  let barrioTexto = String(barrio).trim().toUpperCase();
  
  if (barrioTexto.includes(",") && (barrioTexto.includes("-") || barrioTexto.includes("."))) {
    return ""; 
  }
  
  if (!barrioTexto || 
      barrioTexto === "NULL" || 
      barrioTexto === "CABA" || 
      barrioTexto === "CAPITAL" || 
      barrioTexto === "CAPITAL FEDERAL" || 
      barrioTexto === "BUENOS AIRES") {
    return ""; 
  }
  
  return barrioTexto;
}

/**
 * CONSULTA API: Obtiene los detalles de Tienda Nube para armar la tabla visual en el HTML.
 */
function obtenerDetallesPreImpresion(arrayIds) {
  let resultadoPedidos = [];
  
  arrayIds.forEach(orderId => {
    if (!orderId) return;
    const url = `https://api.tiendanube.com/v1/${STORE_ID}/orders/${orderId.trim()}`;
    const options = {
      method: "get",
      headers: { "Authentication": `bearer ${ACCESS_TOKEN}`, "User-Agent": "AppAutomation (admin@ecommerce.com)" },
      muteHttpExceptions: true
    };
    
    const response = UrlFetchApp.fetch(url, options);
    if (response.getResponseCode() !== 200) return;
    
    const p = JSON.parse(response.getContentText());
    
    const dniDetectado = rastrearDniSeguro(p);
    const barrioDetectado = extraerBarrioDirecto(p); 
    
    const sh = p.shipping_address || {address: "Retira en Showroom", number: "", floor: ""};
    const direccionLimpia = [sh.address, sh.number, sh.floor].filter(Boolean).join(" ");
    
    resultadoPedidos.push({
      id: orderId.trim(),
      numero: p.number,
      nombre: p.customer.name || "S/N",
      dni: dniDetectado,
      localidad: barrioDetectado ? barrioDetectado : " - ", 
      direccion: direccionLimpia
    });
  });
  
  return resultadoPedidos;
}

/**
 * MOTOR PDF: Duplica la plantilla de Drive, mapea los tags y exporta el PDF final.
 */
function generarPDFRecibosDesdeTiendanube(arrayIds) {
  const ahora = new Date();
  const fechaDoc = Utilities.formatDate(ahora, "GMT-3", "dd-MM-yyyy");
  const docTemporal = DriveApp.getFileById(TEMPLATE_ID).makeCopy(`Doc_Temp_${fechaDoc}`);
  const doc = DocumentApp.openById(docTemporal.getId());
  const body = doc.getBody();
  
  let ejecucionNro = 0;

  arrayIds.forEach(orderId => {
    if (!orderId) return;
    const url = `https://api.tiendanube.com/v1/${STORE_ID}/orders/${orderId.trim()}`;
    const options = {
      method: "get",
      headers: { "Authentication": `bearer ${ACCESS_TOKEN}`, "User-Agent": "AppAutomation (admin@ecommerce.com)" },
      muteHttpExceptions: true
    };
    
    const response = UrlFetchApp.fetch(url, options);
    if (response.getResponseCode() !== 200) return; 
    
    const p = JSON.parse(response.getContentText());
    
    if (ejecucionNro > 0) {
      body.appendPageBreak();
      const tempDoc = DocumentApp.openById(TEMPLATE_ID).getBody();
      for (let j = 0; j < tempDoc.getNumChildren(); j++) {
        const el = tempDoc.getChild(j);
        if (el.getType() == DocumentApp.ElementType.PARAGRAPH) body.appendParagraph(el.asParagraph().copy());
      }
    }
    
    const sh = p.shipping_address || {address: "Retira en Showroom", number: "", floor: ""};
    const barrioDirecto = extraerBarrioDirecto(p); 
    
    let direccionCompleta = "";
    if (barrioDirecto) {
      direccionCompleta = [sh.address, sh.number, sh.floor, `(${barrioDirecto})`].filter(Boolean).join(" ");
    } else {
      direccionCompleta = [sh.address, sh.number, sh.floor].filter(Boolean).join(" ");
    }
    
    const skus = p.products.map(prod => `${prod.sku || prod.name} - x${prod.quantity}`).join("\n");
    const dniCliente = rastrearDniSeguro(p);
    const telefonoCliente = p.customer.phone || p.shipping_address?.phone || " - ";
    const notasPedido = p.note || " SIN NOTAS ";
    
    const tags = { 
      '{{Orden}}': p.number, 
      '{{DNI}}': dniCliente, 
      '{{NombreCompleto}}': p.customer.name || "S/N", 
      '{{Telefono}}': telefonoCliente, 
      '{{Direccion}}': direccionCompleta, 
      '{{SKU}}': skus, 
      '{{Notas}}': notasPedido 
    };
    
    for (let tag in tags) {
      let valor = (tags[tag] || "").toString().toUpperCase();
      let encontrado = body.findText(tag);
      
      while (encontrado) {
        const r = encontrado.getElement().asText();
        const startIdx = encontrado.getStartOffset();
        const endIdx = encontrado.getEndOffsetInclusive();
        
        if (startIdx >= 0 && endIdx >= startIdx) {
          r.deleteText(startIdx, endIdx); 
          r.insertText(startIdx, valor);
        }
        encontrado = body.findText(tag, encontrado);
      }
    }
    ejecucionNro++;
  });
  
  doc.saveAndClose();
  const pdfBlob = docTemporal.getAs(MimeType.PDF);
  const base64Data = Utilities.base64Encode(pdfBlob.getBytes());
  docTemporal.setTrashed(true);
  
  return { filename: `Recibos_Logistica_${fechaDoc}.pdf`, base64: base64Data };
}
