(function () {
  'use strict';

  var cfg = window.CFDI_SALES_CONFIG || {};
  var core = window.CfdiExcelCore;
  var DEMO_MAX_FILES = 5;
  var lastResult = null;

  var fmtMxn = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  function escHtml(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyConfig() {
    var prices = cfg.prices || {};
    var waNum = (cfg.whatsappNumber || '5215500000000').replace(/\D/g, '');
    var waText = encodeURIComponent(cfg.whatsappMessage || 'Hola, me interesa CFDI→Excel Pro.');
    var waUrl = 'https://wa.me/' + waNum + '?text=' + waText;

    var brandEl = document.getElementById('nav-brand');
    if (brandEl && cfg.brandName) brandEl.textContent = cfg.brandName;

    var setText = function (id, txt) {
      var node = document.getElementById(id);
      if (node) node.textContent = txt;
    };

    if (prices.individualMxn) setText('price-ind-mxn', '$' + prices.individualMxn.toLocaleString('es-MX') + ' MXN');
    if (prices.individualUsd) setText('price-ind-usd', '≈ $' + prices.individualUsd + ' USD · Pago único');
    if (prices.despachoMxn) setText('price-desp-mxn', '$' + prices.despachoMxn.toLocaleString('es-MX') + ' MXN');
    if (prices.despachoUsd) setText('price-desp-usd', '≈ $' + prices.despachoUsd + ' USD · Pago único');
    if (prices.expressMxn) setText('price-exp-mxn', '$' + prices.expressMxn.toLocaleString('es-MX') + ' MXN');
    if (prices.expressUsd) setText('price-exp-usd', '≈ $' + prices.expressUsd + ' USD · Pago único');
    if (cfg.speiInfo) setText('spei-text', cfg.speiInfo);

    var setHrefAll = function (selector, url) {
      if (!url) return;
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (a) {
        a.setAttribute('href', url);
      });
    };
    setHrefAll('.pay-mp', cfg.mercadoPagoUrl);
    setHrefAll('.pay-stripe', cfg.stripeUrl);
    setHrefAll('.pay-gumroad', cfg.gumroadUrl);
    setHrefAll('.pay-wa', waUrl);

    var fab = document.getElementById('whatsapp-fab');
    if (fab) fab.setAttribute('href', waUrl);
  }

  function base64ToUint8Array(b64) {
    var bin = atob(b64);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function readFiles(fileList) {
    var list = Array.prototype.slice.call(fileList || []);
    return Promise.all(
      list.map(function (f) {
        return new Promise(function (resolve) {
          var r = new FileReader();
          r.onload = function () {
            resolve({ name: f.name, content: new Uint8Array(r.result) });
          };
          r.onerror = function () { resolve(null); };
          r.readAsArrayBuffer(f);
        });
      })
    ).then(function (items) {
      return items.filter(Boolean);
    });
  }

  function renderDemoResult(res, showLimitBanner) {
    lastResult = res;
    var banner = document.getElementById('demo-limit-banner');
    if (banner) {
      banner.classList.toggle('visible', Boolean(showLimitBanner));
    }

    document.getElementById('d-valid').textContent = String(res.meta.validCount);
    document.getElementById('d-ingresos').textContent = fmtMxn.format(res.kpis.ingresosNetosMxn || 0);
    document.getElementById('d-gastos').textContent = fmtMxn.format(res.kpis.gastosNetosMxn || 0);
    document.getElementById('d-iva').textContent = fmtMxn.format(res.kpis.ivaCargoFavorEstimadoMxn || 0);
    document.getElementById('d-alertas').textContent = String((res.alertas || []).length);

    var exportBtn = document.getElementById('demo-export-xlsx-btn');
    exportBtn.disabled = false;

    var wrap = document.getElementById('demo-table-wrap');
    if (!res.facturas.length) {
      wrap.innerHTML = '<p style="text-align:center;color:#64748b;padding:24px;">No se encontraron comprobantes CFDI válidos en los archivos cargados.</p>';
      return;
    }

    var rows = res.facturas
      .map(function (f) {
        return (
          '<tr>' +
          '<td>' + escHtml(f.clasificacion) + '</td>' +
          '<td>' + escHtml(f.tipo) + '</td>' +
          '<td>' + escHtml(f.fechaSoloDia) + '</td>' +
          '<td>' + escHtml(f.rfcEmisor) + '</td>' +
          '<td>' + escHtml(f.rfcReceptor) + '</td>' +
          '<td>' + escHtml(f.moneda) + '</td>' +
          '<td class="num"><strong>' + escHtml(fmtMxn.format(f.totalMxn)) + '</strong></td>' +
          '<td>' + escHtml(f.validacion) + '</td>' +
          '</tr>'
        );
      })
      .join('');

    wrap.innerHTML =
      '<table><thead><tr>' +
      '<th>Clasificación</th><th>Tipo</th><th>Fecha</th><th>RFC Emisor</th><th>RFC Receptor</th><th>Moneda</th><th class="num">Total MXN</th><th>Validación</th>' +
      '</tr></thead><tbody>' +
      rows +
      '</tbody></table>';
  }

  applyConfig();

  var sampleBtn = document.getElementById('demo-sample-btn');
  var fileInput = document.getElementById('demo-file-input');
  var exportBtn = document.getElementById('demo-export-xlsx-btn');

  if (sampleBtn && core) {
    sampleBtn.addEventListener('click', function () {
      if (!window.CFDI_DEMO_ZIP_BASE64) return;
      var input = [
        { name: 'demo_cfdi_paquete.zip', content: base64ToUint8Array(window.CFDI_DEMO_ZIP_BASE64) },
      ];
      core.processBatch(input, { despachoNombre: 'Demo Interactivo CFDI→Excel Pro' }).then(function (res) {
        renderDemoResult(res, false);
      });
    });
  }

  if (fileInput && core) {
    fileInput.addEventListener('change', function (e) {
      readFiles(e.target.files).then(function (loaded) {
        if (!loaded.length) return;
        var exceededInputCount = loaded.length > DEMO_MAX_FILES;
        return core
          .processBatch(loaded, { maxFiles: DEMO_MAX_FILES, despachoNombre: 'Demo Limitado (5 XML)' })
          .then(function (res) {
            var overLimit = exceededInputCount || Boolean(res.meta.truncatedByMaxFiles);
            renderDemoResult(res, overLimit);
          });
      });
      e.target.value = '';
    });
  }

  if (exportBtn && core) {
    exportBtn.addEventListener('click', function () {
      if (!lastResult) return;
      exportBtn.disabled = true;
      core
        .buildExcelBuffer(lastResult)
        .then(function (bytes) {
          var blob = new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'CFDI-Excel-Pro_Demo.xlsx';
          document.body.appendChild(a);
          a.click();
          setTimeout(function () {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          }, 500);
        })
        .finally(function () {
          exportBtn.disabled = false;
        });
    });
  }
})();
