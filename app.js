// ---------------------------
// Estado y almacenamiento
// ---------------------------
const LS_KEY = 'neural_pos_veterinaria_demo_state_v1';
let state = {
  config: {
    negocio: 'Neural POS Veterinaria',
    ivaDefault: 0,
    mensajeTicket: '¡Gracias por confiar en nosotros! 🐾'
  },
  categorias: ['Medicamentos','Vacunas','Alimento','Accesorios','Servicios'],
  inventario: [],
  tutores: [],
  mascotas: [],
  citas: [],
  expediente: [],
  ventas: [], // historial de tickets
};

function loadState(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(raw){
      const parsed = JSON.parse(raw);
      state = Object.assign(state, parsed);

  // Migración v0 (Farmacia) -> Veterinaria
  if (Array.isArray(state.clientes) && !Array.isArray(state.tutores)) {
    state.tutores = state.clientes;
  }
  if (!Array.isArray(state.mascotas)) state.mascotas = [];
  if (!Array.isArray(state.citas)) state.citas = [];
  if (!Array.isArray(state.expediente)) state.expediente = [];
    }
  }catch(e){console.error('loadState',e);}
  if(!Array.isArray(state.tutores)) state.tutores = [];
  if(!Array.isArray(state.mascotas)) state.mascotas = [];
  if(!Array.isArray(state.citas)) state.citas = [];
  if(!Array.isArray(state.expediente)) state.expediente = [];

  if(!Array.isArray(state.categorias) || !state.categorias.length){
    state.categorias = ['Original','Genérico','Controlado','Perfumería'];
  }
}
function saveState(){
  try{
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  }catch(e){console.error('saveState',e);}
}
function money(v){return '$'+(Number(v)||0).toFixed(2);}
function escapeHtml(str){
  return String(str??'')
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#039;');
}

loadState();

// Asegurar estructura de lotes en inventario
function ensureLotesStructure() {
  if (!Array.isArray(state.inventario)) state.inventario = [];
  state.inventario.forEach(p => {
    if (!Array.isArray(p.lotes)) p.lotes = [];
    // Normalizar campos numéricos
    p.stockPiso = Number(p.stockPiso ?? p.stock ?? 0) || 0;
    p.stockBodega = Number(p.stockBodega ?? 0) || 0;
    p.stockMin = Number(p.stockMin ?? 0) || 0;
  });
}
ensureLotesStructure();

// ---------------------------
// Navegación SPA
// ---------------------------
const navItems = document.querySelectorAll('.nav-item');
const pages = {
  dashboard: document.getElementById('page-dashboard'),
  ventas: document.getElementById('page-ventas'),
  inventario: document.getElementById('page-inventario'),
  bodega: document.getElementById('page-bodega'),
  tutores: document.getElementById('page-tutores'),
  mascotas: document.getElementById('page-mascotas'),
  citas: document.getElementById('page-citas'),
  expediente: document.getElementById('page-expediente'),
  historial: document.getElementById('page-historial'),
  reportes: document.getElementById('page-reportes'),
  config: document.getElementById('page-config'),
};
const pageTitle = document.getElementById('pageTitle');
const sidebar = document.getElementById('sidebar');
const btnBurger = document.getElementById('btnBurger');

navItems.forEach(item=>{
  item.addEventListener('click',()=>{
    const page = item.dataset.page;
    navItems.forEach(i=>i.classList.remove('active'));
    item.classList.add('active');
    Object.values(pages).forEach(p=>p.classList.remove('active'));
    pages[page].classList.add('active');
    pageTitle.textContent = item.textContent.trim();
    sidebar.classList.remove('open');

    if(page==='dashboard') renderDashboard();
    if(page==='ventas') { renderCatalog(currentFilter); paintCart(); }
    if(page==='inventario') renderInventario();
    if(page==='bodega') renderBodega();
    if(page==='tutores') renderTutores();
    if(page==='mascotas') renderMascotas();
    if(page==='citas') renderCitas();
    if(page==='expediente') renderExpediente();
    if(page==='historial') renderHistorial();
    if(page==='reportes') renderReportes();
    if(page==='config') loadConfigForm();
  });
});

btnBurger.addEventListener('click',()=>{ sidebar.classList.toggle('open'); });

// ---------------------------
// VENTAS
// ---------------------------
let CART = [];
let currentFilter = '';

const elProductosGrid = document.getElementById('productosGrid');
const elProductosEmpty = document.getElementById('productosEmpty');
const elSearch = document.getElementById('search');
const elScan = document.getElementById('scan');
const elBtnClear = document.getElementById('btnClear');
const elBtnDemoInv = document.getElementById('btnDemoInv');
const elBtnVaciar = document.getElementById('btnVaciar');
const elTablaCarritoBody = document.getElementById('tablaCarritoBody');
const elDescPorc = document.getElementById('descPorc');
const elIvaPorc = document.getElementById('ivaPorc');
const elExtraConcepto = document.getElementById('extraConcepto');
const elExtraMonto = document.getElementById('extraMonto');
const elNotas = document.getElementById('notas');
const elTutorSelect = document.getElementById('tutorSelect');
const elMascotaSelect = document.getElementById('mascotaSelect');
const elFormaPago = document.getElementById('formaPago');
const elLblSubtotal = document.getElementById('lblSubtotal');
const elLblDesc = document.getElementById('lblDesc');
const elLblExtra = document.getElementById('lblExtra');
const elLblIva = document.getElementById('lblIva');
const elLblTotal = document.getElementById('lblTotal');
const elTicketPreview = document.getElementById('ticketPreview');
const elBtnCobrar = document.getElementById('btnCobrar');


// Selectores de tutor/mascota en Ventas
function fillTutorSelect(){
  if(!elTutorSelect) return;
  const tutores = (state.tutores||[]).slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
  elTutorSelect.innerHTML = '<option value="">Sin tutor</option>' + tutores.map(t=>`<option value="${t.id}">${escapeHtml(t.nombre||'')}</option>`).join('');
}
function fillMascotaSelectForTutor(){
  if(!elMascotaSelect) return;
  const tutorId = elTutorSelect?.value || '';
  const mascotas = (state.mascotas||[]).filter(m=>!tutorId || m.tutorId===tutorId)
    .slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
  elMascotaSelect.innerHTML = '<option value="">Sin mascota</option>' + mascotas.map(m=>`<option value="${m.id}">${escapeHtml(m.nombre||'')}</option>`).join('');
}
function syncTutorMascotaSelectors(){
  fillMascotaSelectForTutor();
  paintTotals();
}
elTutorSelect?.addEventListener('change', syncTutorMascotaSelectors);

elMascotaSelect?.addEventListener('change', ()=>{
  const mid = elMascotaSelect.value || '';
  if(mid){
    const m = (state.mascotas||[]).find(x=>x.id===mid);
    if(m && m.tutorId){
      elTutorSelect.value = m.tutorId;
      fillMascotaSelectForTutor();
      elMascotaSelect.value = mid;
    }
  }
  paintTotals();
});


function ensureDemoInventory(){
  if(!state.inventario || !state.inventario.length){
    state.inventario = [
      {
        id:'PARA-500', sku:'PARA-500', nombre:'Paracetamol 500 mg',
        precio:95, costo:60,
        stockPiso:10, stockBodega:0, stockMin:3,
        caducidad:'', lote:'L-001', categoria:'Genérico',
        imagen:null, lotes:[]
      },
      {
        id:'IBU-400', sku:'IBU-400', nombre:'Ibuprofeno 400 mg',
        precio:120, costo:70,
        stockPiso:8, stockBodega:0, stockMin:3,
        caducidad:'', lote:'L-002', categoria:'Genérico',
        imagen:null, lotes:[]
      },
      {
        id:'AMOX-500', sku:'AMOX-500', nombre:'Amoxicilina 500 mg',
        precio:180, costo:100,
        stockPiso:6, stockBodega:0, stockMin:2,
        caducidad:'', lote:'L-003', categoria:'Original',
        imagen:null, lotes:[]
      },
      {
        id:'CONS-001', sku:'CONS-001', nombre:'Consulta médica',
        precio:100, costo:0,
        stockPiso:999, stockBodega:0, stockMin:0,
        caducidad:'', lote:'SERV', categoria:'Servicio',
        imagen:null, lotes:[]
      },
    ];
    saveState();
    ensureLotesStructure();
    renderInventario();
  }
}

function renderCatalog(filter=''){
  currentFilter = filter;
  const q = filter.trim().toLowerCase();
  const items = state.inventario.filter(p=>{
    if(!q) return true;
    return (p.nombre||'').toLowerCase().includes(q) || (p.sku||'').toLowerCase().includes(q);
  });
  elProductosGrid.innerHTML = '';
  if(!items.length){
    elProductosEmpty.style.display='block';
    return;
  }
  elProductosEmpty.style.display='none';
  items.forEach(prod=>{
    const card = document.createElement('div');
    card.className='producto-card';
    const imgBox = document.createElement('div');
    imgBox.className='producto-img';
    if(prod.imagen){
      const im=document.createElement('img');
      im.src=prod.imagen;
      imgBox.appendChild(im);
    }else{
      imgBox.textContent='💊';
    }
    const nameEl = document.createElement('div');
    nameEl.className='producto-nombre';
    nameEl.textContent=prod.nombre;
    const skuEl = document.createElement('div');
    skuEl.className='producto-sku';
    skuEl.textContent=prod.sku;
    const priceEl = document.createElement('div');
    priceEl.className='producto-precio';
    priceEl.textContent = money(prod.precio);
    const stockVal = (prod.stockPiso ?? prod.stock ?? 0);
    const stockEl = document.createElement('div');
    stockEl.className='producto-stock';
    stockEl.textContent = 'Stock piso: '+stockVal;
    const footer = document.createElement('div');
    footer.className='producto-footer';
    const btnAdd = document.createElement('button');
    btnAdd.className='btn-add';
    btnAdd.innerHTML='<span>+</span><span>Agregar</span>';
    btnAdd.disabled = stockVal<=0;
    btnAdd.style.opacity = stockVal<=0 ? 0.5 : 1;
    btnAdd.addEventListener('click',()=>addToCart(prod.id));
    footer.appendChild(btnAdd);
    card.appendChild(imgBox);
    card.appendChild(nameEl);
    card.appendChild(skuEl);
    card.appendChild(priceEl);
    card.appendChild(stockEl);
    card.appendChild(footer);
    elProductosGrid.appendChild(card);
  });
}

function addToCart(prodId){
  const prod = state.inventario.find(p=>p.id===prodId);
  if(!prod){alert('Producto no encontrado');return;}
  const stockVal = (prod.stockPiso ?? prod.stock ?? 0);
  const currentQty = CART.find(i=>i.id===prodId)?.cant || 0;
  if(currentQty >= stockVal){
    alert('No hay suficiente stock en piso para agregar más piezas.');
    return;
  }
  let item = CART.find(i=>i.id===prodId);
  if(!item){
    item = {id:prod.id, sku:prod.sku, nombre:prod.nombre, precio:Number(prod.precio)||0, cant:0};
    CART.push(item);
  }
  item.cant++;
  paintCart();
}
function changeQty(prodId,delta){
  const item = CART.find(i=>i.id===prodId);
  if(!item) return;
  const prod = state.inventario.find(p=>p.id===prodId);
  const stockVal = prod ? (prod.stockPiso ?? prod.stock ?? 0) : Infinity;
  if(delta>0 && item.cant >= stockVal){
    alert('No hay más stock disponible.');
    return;
  }
  item.cant += delta;
  if(item.cant<=0){
    CART = CART.filter(i=>i.id!==prodId);
  }
  paintCart();
}
function removeFromCart(prodId){
  CART = CART.filter(i=>i.id!==prodId);
  paintCart();
}

function getTotals(){
  let subtotal = CART.reduce((acc,i)=>acc + i.precio*i.cant,0);
  const descPorc = Number(elDescPorc.value)||0;
  const ivaPorc = Number(elIvaPorc.value)||0;
  const extraMonto = Number(elExtraMonto.value)||0;
  const descMonto = subtotal*(descPorc/100);
  const base = subtotal - descMonto + extraMonto;
  const ivaMonto = base*(ivaPorc/100);
  const total = base + ivaMonto;
  return {subtotal,descPorc,descMonto,extraMonto,ivaPorc,ivaMonto,total};
}
function paintTotals(){
  const t = getTotals();
  elLblSubtotal.textContent = money(t.subtotal);
  elLblDesc.textContent = money(t.descMonto);
  elLblExtra.textContent = money(t.extraMonto);
  elLblIva.textContent = money(t.ivaMonto);
  elLblTotal.textContent = money(t.total);
  paintTicketPreview();
}

function paintCart(){
  elTablaCarritoBody.innerHTML='';
  if(!CART.length){
    const tr=document.createElement('tr');
    const td=document.createElement('td');
    td.colSpan=5;td.style.textAlign='center';td.style.color='#9ca3af';
    td.textContent='Carrito vacío';
    tr.appendChild(td);elTablaCarritoBody.appendChild(tr);
  }else{
    CART.forEach(item=>{
      const tr=document.createElement('tr');
      const tdProd=document.createElement('td');tdProd.textContent=item.nombre;
      const tdCant=document.createElement('td');
      const cantWrap=document.createElement('div');cantWrap.className='carrito-actions';
      const btnMenos=document.createElement('button');btnMenos.className='qty-btn';btnMenos.textContent='−';
      btnMenos.addEventListener('click',()=>changeQty(item.id,-1));
      const spanCant=document.createElement('span');spanCant.textContent=item.cant;
      const btnMas=document.createElement('button');btnMas.className='qty-btn';btnMas.textContent='+';
      btnMas.addEventListener('click',()=>changeQty(item.id,1));
      cantWrap.appendChild(btnMenos);cantWrap.appendChild(spanCant);cantWrap.appendChild(btnMas);
      tdCant.appendChild(cantWrap);
      const tdPrecio=document.createElement('td');tdPrecio.textContent=money(item.precio);
      const tdSub=document.createElement('td');tdSub.textContent=money(item.precio*item.cant);
      const tdAcc=document.createElement('td');
      const btnDel=document.createElement('button');btnDel.className='qty-btn';btnDel.style.background='#fee2e2';btnDel.textContent='🗑';
      btnDel.addEventListener('click',()=>removeFromCart(item.id));
      tdAcc.appendChild(btnDel);
      tr.appendChild(tdProd);tr.appendChild(tdCant);tr.appendChild(tdPrecio);tr.appendChild(tdSub);tr.appendChild(tdAcc);
      elTablaCarritoBody.appendChild(tr);
    });
  }
  paintTotals();
}

function buildTicketObject(){
  const t = getTotals();
  const now = new Date();
  const idNum = (state.ventas.length || 0) + 1;
  const ticketId = 'T'+String(idNum).padStart(4,'0');

  const tutorId = elTutorSelect.value || '';
  const mascotaId = elMascotaSelect.value || '';
  const tutor = (state.tutores||[]).find(x=>x.id===tutorId) || null;
  const mascota = (state.mascotas||[]).find(x=>x.id===mascotaId) || null;

  return {
    id:ticketId,
    fechaISO:now.toISOString(),
    fechaTexto:now.toLocaleString('es-MX'),
    negocio:state.config.negocio || 'Neural POS Veterinaria',
    tutorId,
    tutorNombre: tutor ? (tutor.nombre||'') : '',
    mascotaId,
    mascotaNombre: mascota ? (mascota.nombre||'') : '',
    items:CART.map(i=>({sku:i.sku,nombre:i.nombre,precio:i.precio,cant:i.cant})),
    subtotal:t.subtotal,
    descPorc:t.descPorc,
    descMonto:t.descMonto,
    extraConcepto:elExtraConcepto.value||'',
    extraMonto:t.extraMonto,
    ivaPorc:t.ivaPorc,
    ivaMonto:t.ivaMonto,
    total:t.total,
    formaPago:elFormaPago.value,
    notas:elNotas.value||'',
    mensajeFinal:state.config.mensajeTicket||'¡Gracias por confiar en nosotros! 🐾'
  };
}

function buildTicketText(ticket){
  const lines=[];
  lines.push(ticket.negocio);
  lines.push('----------------------------------------');
  lines.push('Ticket: '+ticket.id);
  lines.push('Fecha: '+ticket.fechaTexto);
  if(ticket.tutorNombre){lines.push('Tutor: '+ticket.tutorNombre);} 
  if(ticket.mascotaNombre){lines.push('Mascota: '+ticket.mascotaNombre);}
  lines.push('----------------------------------------');
  ticket.items.forEach(it=>{
    lines.push(`${it.nombre}`);
    lines.push(`  ${it.cant} x ${money(it.precio)} = ${money(it.cant*it.precio)}`);
  });
  if(ticket.extraConcepto && ticket.extraMonto>0){
    lines.push('----------------------------------------');
    lines.push(`${ticket.extraConcepto}: ${money(ticket.extraMonto)}`);
  }
  lines.push('----------------------------------------');
  lines.push('Subtotal: '+money(ticket.subtotal));
  lines.push('Descuento: '+money(ticket.descMonto));
  if(ticket.ivaPorc>0){lines.push(`IVA (${ticket.ivaPorc}%): ${money(ticket.ivaMonto)}`);}
  if(ticket.extraMonto>0){lines.push('Extra: '+money(ticket.extraMonto));}
  lines.push('TOTAL:   '+money(ticket.total));
  lines.push('Pago: '+ticket.formaPago);
  if(ticket.notas){
    lines.push('----------------------------------------');
    lines.push('Notas: '+ticket.notas);
  }
  lines.push('----------------------------------------');
  lines.push(ticket.mensajeFinal);
  return lines.join('\n');
}

function paintTicketPreview(){
  if(!CART.length){
    elTicketPreview.textContent='(Vacío)';
    return;
  }
  const ticket=buildTicketObject();
  elTicketPreview.textContent=buildTicketText(ticket);
}

function printTicket(ticket){
  const text = buildTicketText(ticket);
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8">
<title>${ticket.negocio} - ${ticket.id}</title>
<style>
@page { size: 58mm auto; margin: 4mm; }
body{font-family:"Consolas","SF Mono",ui-monospace,monospace;font-size:11px;margin:0;padding:0;}
pre{white-space:pre-wrap;}
</style>
</head><body>
<pre>${text}</pre>
<script>
window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 500); };
<\/script>
</body></html>`;
  const w = window.open('','ticket','width=380,height=600');
  if(!w){alert('No se pudo abrir ventana de impresión. Revisa bloqueador de popups.');return;}
  w.document.open();w.document.write(html);w.document.close();
}

elSearch.addEventListener('input',()=>renderCatalog(elSearch.value));
elScan.addEventListener('keydown',e=>{
  if(e.key==='Enter'){
    const code = elScan.value.trim();
    if(!code) return;
    const prod = state.inventario.find(p=>(p.sku||'').toLowerCase()===code.toLowerCase());
    if(prod){addToCart(prod.id);}else{alert('SKU no encontrado: '+code);}
    elScan.value = '';
    setTimeout(()=>elScan.focus(),0);
  }
});
elBtnClear.addEventListener('click',()=>{
  elSearch.value='';elScan.value='';renderCatalog('');
});
elBtnDemoInv.addEventListener('click',()=>{
  ensureDemoInventory();renderCatalog(elSearch.value);saveState();alert('Inventario demo cargado.');
});
elBtnVaciar.addEventListener('click',()=>{CART=[];paintCart();});

[elDescPorc,elIvaPorc,elExtraMonto,elExtraConcepto,elNotas,elFormaPago,elTutorSelect,elMascotaSelect].forEach(ctrl=>{
  ctrl.addEventListener('input',paintTotals);
  ctrl.addEventListener('change',paintTotals);
});

elBtnCobrar.addEventListener('click',()=>{
  if(!CART.length){alert('Carrito vacío.');return;}
  const ticket=buildTicketObject();

  // Descontar stock en inventario (stock piso)
  CART.forEach(item=>{
    const prod = state.inventario.find(p=>p.id===item.id);
    if(prod){
      const actual = Number(prod.stockPiso || prod.stock || 0);
      let nuevo = actual - item.cant;
      if(nuevo<0) nuevo=0;
      prod.stockPiso = nuevo;
    }
  });

  state.ventas.push(ticket);
  saveState();
  printTicket(ticket);
  CART=[];
  elDescPorc.value=0;
  elExtraConcepto.value='';
  elExtraMonto.value=0;
  elNotas.value='';
  elTutorSelect.value='';
  elMascotaSelect.value='';
  elIvaPorc.value = state.config.ivaDefault || 0;
  paintCart();
  renderCatalog(currentFilter);
  renderDashboard();
  renderHistorial();
  renderReportes();
  renderInventario();
  renderBodega();
});

// ---------------------------
// INVENTARIO
// ---------------------------
const elInvImagen = document.getElementById('invImagen');
const elInvImagenPreview = document.getElementById('invImagenPreview');
const elInvSku = document.getElementById('invSku');
const elInvNombre = document.getElementById('invNombre');
const elInvPrecio = document.getElementById('invPrecio');
const elInvCosto = document.getElementById('invCosto');
const elInvStockPiso = document.getElementById('invStockPiso');
const elInvStockBodega = document.getElementById('invStockBodega');
const elInvStockMin = document.getElementById('invStockMin');
const elInvLote = document.getElementById('invLote');
const elInvCaducidad = document.getElementById('invCaducidad');
const elInvCategoria = document.getElementById('invCategoria');
const elInvCategoriaNueva = document.getElementById('invCategoriaNueva');
const elBtnInvAgregarCategoria = document.getElementById('btnInvAgregarCategoria');
const elBtnInvGuardar = document.getElementById('btnInvGuardar');
const elBtnInvNuevo = document.getElementById('btnInvNuevo');
const elBtnInvCargarDemo = document.getElementById('btnInvCargarDemo');
const elBtnInvExportCsv = document.getElementById('btnInvExportCsv');
const elBtnInvExportPdf = document.getElementById('btnInvExportPdf');
const elTablaInventario = document.getElementById('tablaInventario');

let invEditId = null;
let invImagenData = null;

function fillCategoriasSelect(){
  elInvCategoria.innerHTML='';
  const optVacio=document.createElement('option');
  optVacio.value='';optVacio.textContent='Sin categoría';
  elInvCategoria.appendChild(optVacio);
  state.categorias.forEach(cat=>{
    const opt=document.createElement('option');
    opt.value=cat;opt.textContent=cat;
    elInvCategoria.appendChild(opt);
  });
}

function clearInvForm(){
  invEditId = null;
  invImagenData = null;
  elInvImagen.value='';
  elInvImagenPreview.innerHTML='💊';
  elInvSku.value='';
  elInvNombre.value='';
  elInvPrecio.value='';
  elInvCosto.value='';
  elInvStockPiso.value='';
  elInvStockBodega.value='';
  elInvStockMin.value='';
  elInvLote.value='';
  elInvCaducidad.value='';
  elInvCategoria.value='';
}

elInvImagen.addEventListener('change',()=>{
  const file = elInvImagen.files[0];
  if(!file){invImagenData=null;elInvImagenPreview.innerHTML='💊';return;}
  const reader = new FileReader();
  reader.onload = e=>{
    invImagenData = e.target.result;
    elInvImagenPreview.innerHTML='';
    const img = document.createElement('img');
    img.src = invImagenData;
    elInvImagenPreview.appendChild(img);
  };
  reader.readAsDataURL(file);
});

elBtnInvAgregarCategoria.addEventListener('click',()=>{
  const nueva = elInvCategoriaNueva.value.trim();
  if(!nueva){alert('Escribe una categoría.');return;}
  if(!state.categorias.includes(nueva)){
    state.categorias.push(nueva);
    saveState();
    fillCategoriasSelect();
    elInvCategoria.value = nueva;
  }else{
    elInvCategoria.value = nueva;
  }
  elInvCategoriaNueva.value='';
});

elBtnInvNuevo.addEventListener('click',clearInvForm);

elBtnInvGuardar.addEventListener('click',()=>{
  const sku = elInvSku.value.trim();
  const nombre = elInvNombre.value.trim();
  const precio = Number(elInvPrecio.value)||0;
  const costo = Number(elInvCosto.value)||0;
  const stockPiso = Number(elInvStockPiso.value)||0;
  const stockBodega = Number(elInvStockBodega.value)||0;
  const stockMin = Number(elInvStockMin.value)||0;
  const lote = elInvLote.value.trim();
  const caducidad = elInvCaducidad.value;
  const categoria = elInvCategoria.value;

  if(!sku){alert('SKU es obligatorio.');return;}
  if(!nombre){alert('Nombre es obligatorio.');return;}
  if(precio<=0){alert('Precio debe ser mayor a 0.');return;}

  if(!invEditId){
    // nuevo
    if(state.inventario.some(p=>p.sku===sku)){
      alert('Ya existe un producto con ese SKU.');
      return;
    }
    const nuevo = {
      id: sku,
      sku,
      nombre,
      precio,
      costo,
      stockPiso,
      stockBodega,
      stockMin,
      lote,
      caducidad,
      categoria,
      imagen: invImagenData || null,
      lotes: []
    };
    state.inventario.push(nuevo);
  }else{
    // editar
    const prod = state.inventario.find(p=>p.id===invEditId);
    if(!prod){alert('Producto no encontrado.');return;}
    // si cambia SKU, validar duplicado
    if(prod.sku !== sku && state.inventario.some(p=>p.sku===sku)){
      alert('Ya existe un producto con ese SKU.');
      return;
    }
    prod.sku = sku;
    prod.id = sku; // usamos SKU como id
    prod.nombre = nombre;
    prod.precio = precio;
    prod.costo = costo;
    prod.stockPiso = stockPiso;
    prod.stockBodega = stockBodega;
    prod.stockMin = stockMin;
    prod.lote = lote;
    prod.caducidad = caducidad;
    prod.categoria = categoria;
    if(!Array.isArray(prod.lotes)) prod.lotes = [];
    if(invImagenData!==null){
      prod.imagen = invImagenData;
    }
  }
  ensureLotesStructure();
  saveState();
  clearInvForm();
  renderInventario();
  renderCatalog(currentFilter);
  renderBodega();
  alert('Producto guardado.');
});

elBtnInvCargarDemo.addEventListener('click',()=>{
  ensureDemoInventory();
  ensureLotesStructure();
  renderInventario();
  renderCatalog(currentFilter);
  renderBodega();
  alert('Inventario demo cargado.');
});

function exportInventarioCsv(){
  if(!state.inventario.length){
    alert('No hay productos en inventario.');
    return;
  }
  const header = ['SKU','Nombre','Precio','Costo','StockPiso','StockBodega','StockMin','Lote','Caducidad','Categoria'];
  const rows = state.inventario.map(p=>[
    p.sku||'',
    p.nombre||'',
    Number(p.precio||0).toFixed(2),
    Number(p.costo||0).toFixed(2),
    (p.stockPiso ?? p.stock ?? 0),
    (p.stockBodega ?? 0),
    (p.stockMin ?? 0),
    p.lote||'',
    p.caducidad||'',
    p.categoria||''
  ]);
  const csvLines = [
    header.join(','),
    ...rows.map(r=>r.map(v=>{
      const s = String(v ?? '');
      return '"'+s.replace(/"/g,'""')+'"';
    }).join(','))
  ];
  const blob = new Blob([csvLines.join('\n')],{type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'inventario_farmacia_dp.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function exportInventarioPdf(){
  if(!state.inventario.length){
    alert('No hay productos en inventario.');
    return;
  }
  let html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
<title>Inventario Farmacia</title>
<style>
@page { size: A4; margin: 15mm; }
body{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:11px;color:#111827;margin:0;padding:0;}
h1{font-size:16px;margin-bottom:8px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th,td{border:1px solid #e5e7eb;padding:4px 6px;text-align:left;}
th{background:#f3f4f6;}
tr:nth-child(even){background:#f9fafb;}
</style>
</head><body>
<h1>Inventario - ${state.config.negocio||'Farmacia DP'}</h1>
<table><thead><tr>
<th>SKU</th><th>Nombre</th><th>Precio</th><th>Costo</th><th>Piso</th><th>Bodega</th><th>Mín</th><th>Lote</th><th>Caducidad</th><th>Categoría</th>
</tr></thead><tbody>`;
  state.inventario.forEach(p=>{
    const stockPiso = p.stockPiso ?? p.stock ?? 0;
    const stockBod = p.stockBodega ?? 0;
    const stockMin = p.stockMin ?? 0;
    html += `<tr>
<td>${p.sku||''}</td>
<td>${p.nombre||''}</td>
<td>${Number(p.precio||0).toFixed(2)}</td>
<td>${Number(p.costo||0).toFixed(2)}</td>
<td>${stockPiso}</td>
<td>${stockBod}</td>
<td>${stockMin}</td>
<td>${p.lote||''}</td>
<td>${p.caducidad||''}</td>
<td>${p.categoria||''}</td>
</tr>`;
  });
  html += `</tbody></table>
<script>
window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 600); };
<\/script>
</body></html>`;
  const w = window.open('','inv','width=900,height=700');
  if(!w){alert('No se pudo abrir ventana para PDF.');return;}
  w.document.open();w.document.write(html);w.document.close();
}

elBtnInvExportCsv.addEventListener('click',exportInventarioCsv);
elBtnInvExportPdf.addEventListener('click',exportInventarioPdf);

function renderInventario(){
  ensureLotesStructure();
  fillCategoriasSelect();
  elTablaInventario.innerHTML='';
  if(!state.inventario.length){
    const tr=document.createElement('tr');
    const td=document.createElement('td');
    td.colSpan=9;td.style.textAlign='center';td.style.color='#9ca3af';
    td.textContent='Sin productos. Usa "Cargar demo" o agrega uno nuevo.';
    tr.appendChild(td);elTablaInventario.appendChild(tr);
    return;
  }
  state.inventario.forEach((p,idx)=>{
    const tr=document.createElement('tr');

    const stockPiso = p.stockPiso ?? p.stock ?? 0;
    const stockMin = p.stockMin ?? 0;

    if(stockPiso <= 0){
      tr.style.backgroundColor = '#fee2e2'; // rojo claro sin stock
    }else if(stockMin > 0 && stockPiso <= stockMin){
      tr.style.backgroundColor = '#fef9c3'; // amarillo cuando está en mínimo
    }

    const tdImg=document.createElement('td');
    const box=document.createElement('div');box.className='inv-img-mini';
    if(p.imagen){
      const im=document.createElement('img');im.src=p.imagen;box.appendChild(im);
    }else{
      box.textContent='💊';
    }
    tdImg.appendChild(box);

    const tdSku=document.createElement('td');tdSku.textContent=p.sku||'';
    const tdNom=document.createElement('td');tdNom.textContent=p.nombre||'';
    const tdPre=document.createElement('td');tdPre.textContent=money(p.precio||0);
    const tdPiso=document.createElement('td');tdPiso.textContent=stockPiso;
    const tdBod=document.createElement('td');tdBod.textContent=p.stockBodega ?? 0;
    const tdCat=document.createElement('td');tdCat.textContent=p.categoria||'';

    const tdLC=document.createElement('td');
    const cad=p.caducidad||'';const lote=p.lote||'';
    tdLC.textContent = `${lote}${cad?(' · '+cad):''}`;

    const tdAcc=document.createElement('td');
    tdAcc.style.whiteSpace='nowrap';
    const btnEdit=document.createElement('button');btnEdit.className='qty-btn';btnEdit.textContent='✏';
    const btnMas=document.createElement('button');btnMas.className='qty-btn';btnMas.textContent='➕';
    const btnDel=document.createElement('button');btnDel.className='qty-btn';btnDel.textContent='🗑';
    btnDel.style.background='#fee2e2';

    btnEdit.addEventListener('click',()=>{
      invEditId = p.id;
      invImagenData = p.imagen || null;
      elInvSku.value = p.sku||'';
      elInvNombre.value = p.nombre||'';
      elInvPrecio.value = p.precio||'';
      elInvCosto.value = p.costo||'';
      elInvStockPiso.value = p.stockPiso ?? p.stock ?? 0;
      elInvStockBodega.value = p.stockBodega ?? 0;
      elInvStockMin.value = p.stockMin ?? 0;
      elInvLote.value = p.lote || '';
      elInvCaducidad.value = p.caducidad || '';
      elInvCategoria.value = p.categoria || '';
      if(p.imagen){
        elInvImagenPreview.innerHTML='';
        const im=document.createElement('img');im.src=p.imagen;elInvImagenPreview.appendChild(im);
      }else{
        elInvImagenPreview.innerHTML='💊';
      }
    });
    btnMas.addEventListener('click',()=>{
      const addPiso = Number(prompt('¿Cuántas piezas agregar a PISO?', '0')||'0');
      const addBod = Number(prompt('¿Cuántas piezas agregar a BODEGA?', '0')||'0');
      if(!isNaN(addPiso)&&addPiso>0){
        p.stockPiso = (p.stockPiso ?? p.stock ?? 0) + addPiso;
      }
      if(!isNaN(addBod)&&addBod>0){
        p.stockBodega = (p.stockBodega ?? 0) + addBod;
        if(!Array.isArray(p.lotes)) p.lotes = [];
        // lote rápido sin datos
        p.lotes.push({
          id: 'L'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
          lote: 'SIN-LOTE',
          caducidad: '',
          cantidad: addBod
        });
      }
      saveState();
      renderInventario();
      renderCatalog(currentFilter);
      renderBodega();
    });
    btnDel.addEventListener('click',()=>{
      if(!confirm('¿Eliminar producto del inventario?')) return;
      state.inventario.splice(idx,1);
      saveState();
      renderInventario();
      renderCatalog(currentFilter);
      renderBodega();
    });

    tdAcc.appendChild(btnEdit);
    tdAcc.appendChild(btnMas);
    tdAcc.appendChild(btnDel);

    tr.appendChild(tdImg);
    tr.appendChild(tdSku);
    tr.appendChild(tdNom);
    tr.appendChild(tdPre);
    tr.appendChild(tdPiso);
    tr.appendChild(tdBod);
    tr.appendChild(tdCat);
    tr.appendChild(tdLC);
    tr.appendChild(tdAcc);

    elTablaInventario.appendChild(tr);
  });
}

// ---------------------------
// TUTORES / PACIENTES / CITAS / EXPEDIENTE
// ---------------------------

function id(prefix='id'){
  return prefix + '_' + Math.random().toString(16).slice(2) + '_' + Date.now().toString(16);
}
function todayISO(){
  const d = new Date();
  const off = d.getTimezoneOffset();
  // normalizar a fecha local
  const local = new Date(d.getTime() - off*60000);
  return local.toISOString().slice(0,10);
}
function fmtDateShort(iso){
  if(!iso) return '';
  try{
    const [y,m,d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }catch(e){ return iso; }
}

function getTutor(tutorId){
  return (state.tutores||[]).find(t=>t.id===tutorId) || null;
}
function getMascota(mascotaId){
  return (state.mascotas||[]).find(m=>m.id===mascotaId) || null;
}
function tutorLabel(t){
  if(!t) return '—';
  return `${t.nombre || ''}${t.tel ? ' · '+t.tel : ''}`.trim();
}
function mascotaLabel(m){
  if(!m) return '—';
  const edad = (m.edad!=='' && m.edad!==null && m.edad!==undefined) ? ` · ${m.edad}a` : '';
  return `${m.nombre || ''} (${m.especie || '—'})${edad}`.trim();
}
function gotoPage(pageKey){
  const item = document.querySelector(`.nav-item[data-page="${pageKey}"]`);
  if(item) item.click();
}

// ---------------------------
// TUTORES
// ---------------------------
let EDIT_TUTOR_ID = null;

const elTutNombre = document.getElementById('tutNombre');
const elTutTel = document.getElementById('tutTel');
const elTutCorreo = document.getElementById('tutCorreo');
const elTutDir = document.getElementById('tutDir');
const elTutNotas = document.getElementById('tutNotas');
const elBtnGuardarTutor = document.getElementById('btnGuardarTutor');
const elBtnLimpiarTutor = document.getElementById('btnLimpiarTutor');
const elListaTutores = document.getElementById('listaTutores');

function limpiarTutorForm(){
  EDIT_TUTOR_ID = null;
  elTutNombre.value = '';
  elTutTel.value = '';
  elTutCorreo.value = '';
  elTutDir.value = '';
  elTutNotas.value = '';
  elBtnGuardarTutor.textContent = 'Guardar tutor';
}

function renderTutores(){
  if(!elListaTutores) return;

  const arr = (state.tutores||[]).slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
  if(!arr.length){
    elListaTutores.innerHTML = '<div class="hint">Aún no hay tutores. Agrega el primero 👇</div>';
  }else{
    elListaTutores.innerHTML = arr.map(t=>{
      const meta = [
        t.tel ? `📞 ${t.tel}` : '',
        t.correo ? `✉️ ${t.correo}` : '',
        t.dir ? `📍 ${t.dir}` : ''
      ].filter(Boolean).join(' · ');
      return `
        <div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px dashed #e5e7eb;padding:6px 0;">
          <div>
            <div><strong>${escapeHtml(t.nombre||'Sin nombre')}</strong></div>
            <div style="font-size:12px;color:#64748b;">${escapeHtml(meta||'')}</div>
            ${t.notas ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">📝 ${escapeHtml(t.notas)}</div>`:''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="btn btn-soft" data-act="edit" data-id="${t.id}">Editar</button>
            <button class="btn btn-outline" data-act="pets" data-id="${t.id}">Ver mascotas</button>
            <button class="btn btn-outline" data-act="del" data-id="${t.id}">Borrar</button>
          </div>
        </div>
      `;
    }).join('');
  }

  // Delegación de eventos
  elListaTutores.querySelectorAll('button[data-act]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const act = btn.dataset.act;
      const tid = btn.dataset.id;
      const t = getTutor(tid);
      if(!t) return;

      if(act==='edit'){
        EDIT_TUTOR_ID = t.id;
        elTutNombre.value = t.nombre||'';
        elTutTel.value = t.tel||'';
        elTutCorreo.value = t.correo||'';
        elTutDir.value = t.dir||'';
        elTutNotas.value = t.notas||'';
        elBtnGuardarTutor.textContent = 'Guardar cambios';
        return;
      }
      if(act==='pets'){
        // ir a pacientes y precargar filtro por tutor
        gotoPage('mascotas');
        setTimeout(()=>{
          const sel = document.getElementById('masTutor');
          if(sel){ sel.value = tid; sel.dispatchEvent(new Event('change')); }
          const busc = document.getElementById('masBuscar');
          if(busc){ busc.value = t.nombre||''; busc.dispatchEvent(new Event('input')); }
        }, 50);
        return;
      }
      if(act==='del'){
        const tieneMascotas = (state.mascotas||[]).some(m=>m.tutorId===tid);
        if(tieneMascotas){
          alert('Este tutor tiene mascotas registradas. Primero elimina o reasigna las mascotas.');
          return;
        }
        if(confirm('¿Borrar tutor?')){
          state.tutores = (state.tutores||[]).filter(x=>x.id!==tid);
          saveState();
          renderTutores();
          refreshAllSelectors();
        }
      }
    });
  });
}

elBtnGuardarTutor?.addEventListener('click', ()=>{
  const nombre = (elTutNombre.value||'').trim();
  if(!nombre){ alert('Pon el nombre del tutor.'); return; }

  const payload = {
    id: EDIT_TUTOR_ID || id('tut'),
    nombre,
    tel: (elTutTel.value||'').trim(),
    correo: (elTutCorreo.value||'').trim(),
    dir: (elTutDir.value||'').trim(),
    notas: (elTutNotas.value||'').trim(),
    createdAt: Date.now()
  };

  const arr = state.tutores || [];
  const idx = arr.findIndex(x=>x.id===payload.id);
  if(idx>=0) arr[idx] = Object.assign(arr[idx], payload);
  else arr.push(payload);

  state.tutores = arr;
  saveState();
  limpiarTutorForm();
  renderTutores();
  refreshAllSelectors();
});

elBtnLimpiarTutor?.addEventListener('click', limpiarTutorForm);

// ---------------------------
// PACIENTES (MASCOTAS)
// ---------------------------
let EDIT_MASCOTA_ID = null;

const elMasTutor = document.getElementById('masTutor');
const elMasNombre = document.getElementById('masNombre');
const elMasEspecie = document.getElementById('masEspecie');
const elMasSexo = document.getElementById('masSexo');
const elMasRaza = document.getElementById('masRaza');
const elMasEdad = document.getElementById('masEdad');
const elMasPeso = document.getElementById('masPeso');
const elMasColor = document.getElementById('masColor');
const elMasNotas = document.getElementById('masNotas');
const elMasBuscar = document.getElementById('masBuscar');
const elTablaMascotas = document.getElementById('tablaMascotas');
const elBtnGuardarMascota = document.getElementById('btnGuardarMascota');
const elBtnLimpiarMascota = document.getElementById('btnLimpiarMascota');

function limpiarMascotaForm(){
  EDIT_MASCOTA_ID = null;
  elMasNombre.value='';
  elMasRaza.value='';
  elMasEdad.value='';
  elMasPeso.value='';
  elMasColor.value='';
  elMasNotas.value='';
  elBtnGuardarMascota.textContent='Guardar paciente';
}

function renderMascotas(){
  // poblar tutores en select
  if(elMasTutor){
  // preservar selección actual para que no se "reseteé" al primer tutor al re-renderizar
  const prevTutorId = elMasTutor.value || '';
    const tutores = (state.tutores||[]).slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
    elMasTutor.innerHTML = tutores.length ? tutores.map(t=>`<option value="${t.id}">${escapeHtml(t.nombre||'')}</option>`).join('') : '<option value="">Primero crea un tutor</option>';
  if(prevTutorId && Array.from(elMasTutor.options).some(o=>o.value===prevTutorId)){
    elMasTutor.value = prevTutorId;
  }
  }

  const q = (elMasBuscar?.value||'').trim().toLowerCase();
  const tutIdFilter = elMasTutor?.value || '';
  let arr = (state.mascotas||[]).slice();

  if(tutIdFilter) arr = arr.filter(m=>m.tutorId===tutIdFilter);

  if(q){
    arr = arr.filter(m=>{
      const t = getTutor(m.tutorId);
      return (m.nombre||'').toLowerCase().includes(q) || (t?.nombre||'').toLowerCase().includes(q);
    });
  }

  arr.sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));

  if(!elTablaMascotas) return;
  if(!arr.length){
    elTablaMascotas.innerHTML = `<tr><td colspan="5" style="color:#64748b;font-size:13px;">No hay pacientes para mostrar.</td></tr>`;
    return;
  }

  elTablaMascotas.innerHTML = arr.map(m=>{
    const t = getTutor(m.tutorId);
    return `
      <tr>
        <td><strong>${escapeHtml(m.nombre||'')}</strong><div style="font-size:12px;color:#64748b;">${escapeHtml(m.raza||'')}</div></td>
        <td>${escapeHtml(m.especie||'')}</td>
        <td>${escapeHtml(t?.nombre||'')}</td>
        <td>${m.peso!=='' && m.peso!=null ? escapeHtml(String(m.peso))+' kg' : '—'}</td>
        <td style="white-space:nowrap;">
          <button class="btn btn-soft" data-act="edit" data-id="${m.id}">Editar</button>
          <button class="btn btn-outline" data-act="exp" data-id="${m.id}">Expediente</button>
          <button class="btn btn-outline" data-act="cita" data-id="${m.id}">Cita</button>
          <button class="btn btn-outline" data-act="del" data-id="${m.id}">Borrar</button>
        </td>
      </tr>
    `;
  }).join('');

  elTablaMascotas.querySelectorAll('button[data-act]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const act = btn.dataset.act;
      const mid = btn.dataset.id;
      const m = getMascota(mid);
      if(!m) return;

      if(act==='edit'){
        EDIT_MASCOTA_ID = m.id;
        elMasTutor.value = m.tutorId || '';
        elMasNombre.value = m.nombre || '';
        elMasEspecie.value = m.especie || 'Perro';
        elMasSexo.value = m.sexo || 'Macho';
        elMasRaza.value = m.raza || '';
        elMasEdad.value = m.edad ?? '';
        elMasPeso.value = m.peso ?? '';
        elMasColor.value = m.color || '';
        elMasNotas.value = m.notas || '';
        elBtnGuardarMascota.textContent='Guardar cambios';
        return;
      }

      if(act==='exp'){
        gotoPage('expediente');
        setTimeout(()=>{
          const sel = document.getElementById('expMascota');
          if(sel){ sel.value = mid; sel.dispatchEvent(new Event('change')); }
        }, 50);
        return;
      }

      if(act==='cita'){
        gotoPage('citas');
        setTimeout(()=>{
          const sel = document.getElementById('citMascota');
          if(sel){ sel.value = mid; sel.dispatchEvent(new Event('change')); }
          const f = document.getElementById('citFecha');
          if(f){ f.value = todayISO(); }
        }, 50);
        return;
      }

      if(act==='del'){
        const tieneCitas = (state.citas||[]).some(c=>c.mascotaId===mid);
        const tieneExp = (state.expediente||[]).some(e=>e.mascotaId===mid);
        if(tieneCitas || tieneExp){
          alert('Esta mascota tiene citas o expediente. Primero elimina esos registros.');
          return;
        }
        if(confirm('¿Borrar paciente?')){
          state.mascotas = (state.mascotas||[]).filter(x=>x.id!==mid);
          saveState();
          renderMascotas();
          refreshAllSelectors();
        }
      }
    });
  });
}

elMasBuscar?.addEventListener('input', renderMascotas);
elMasTutor?.addEventListener('change', renderMascotas);

elBtnGuardarMascota?.addEventListener('click', ()=>{
  const tutorId = elMasTutor?.value || '';
  if(!tutorId){ alert('Primero crea/selecciona un tutor.'); return; }
  const nombre = (elMasNombre.value||'').trim();
  if(!nombre){ alert('Pon el nombre de la mascota.'); return; }

  const payload = {
    id: EDIT_MASCOTA_ID || id('mas'),
    tutorId,
    nombre,
    especie: elMasEspecie.value,
    sexo: elMasSexo.value,
    raza: (elMasRaza.value||'').trim(),
    edad: elMasEdad.value==='' ? '' : Number(elMasEdad.value)||0,
    peso: elMasPeso.value==='' ? '' : Number(elMasPeso.value)||0,
    color: (elMasColor.value||'').trim(),
    notas: (elMasNotas.value||'').trim(),
    createdAt: Date.now()
  };

  const arr = state.mascotas || [];
  const idx = arr.findIndex(x=>x.id===payload.id);
  if(idx>=0) arr[idx] = Object.assign(arr[idx], payload);
  else arr.push(payload);

  state.mascotas = arr;
  saveState();
  limpiarMascotaForm();
  renderMascotas();
  refreshAllSelectors();
});

elBtnLimpiarMascota?.addEventListener('click', limpiarMascotaForm);

// ---------------------------
// CITAS
// ---------------------------
let EDIT_CITA_ID = null;

const elCitMascota = document.getElementById('citMascota');
const elCitFecha = document.getElementById('citFecha');
const elCitHora = document.getElementById('citHora');
const elCitMotivo = document.getElementById('citMotivo');
const elCitVet = document.getElementById('citVet');
const elCitEstado = document.getElementById('citEstado');
const elCitNotas = document.getElementById('citNotas');
const elCitBuscar = document.getElementById('citBuscar');
const elCitFiltroEstado = document.getElementById('citFiltroEstado');
const elTablaCitas = document.getElementById('tablaCitas');
const elBtnGuardarCita = document.getElementById('btnGuardarCita');
const elBtnLimpiarCita = document.getElementById('btnLimpiarCita');
const elBtnIrHoy = document.getElementById('btnIrHoy');

function limpiarCitaForm(){
  EDIT_CITA_ID = null;
  elCitFecha.value = todayISO();
  elCitHora.value = '';
  elCitMotivo.value = '';
  elCitVet.value = '';
  elCitEstado.value = 'Pendiente';
  elCitNotas.value = '';
  elBtnGuardarCita.textContent = 'Guardar cita';
}

function renderCitas(){
  if(elCitMascota){
    const arr = (state.mascotas||[]).slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
    elCitMascota.innerHTML = arr.length ? arr.map(m=>{
      const t = getTutor(m.tutorId);
      return `<option value="${m.id}">${escapeHtml(m.nombre||'')} · ${escapeHtml(t?.nombre||'')}</option>`;
    }).join('') : '<option value="">Primero crea una mascota</option>';
  }

  const q = (elCitBuscar?.value||'').trim().toLowerCase();
  const fEstado = elCitFiltroEstado?.value || '';
  let arr = (state.citas||[]).slice();

  if(fEstado) arr = arr.filter(c=>c.estado===fEstado);
  if(q){
    arr = arr.filter(c=>{
      const m = getMascota(c.mascotaId);
      const t = getTutor(m?.tutorId);
      return (m?.nombre||'').toLowerCase().includes(q) ||
             (t?.nombre||'').toLowerCase().includes(q) ||
             (c.motivo||'').toLowerCase().includes(q);
    });
  }

  // ordenar por fecha/hora desc
  arr.sort((a,b)=>{
    const ka = (a.fecha||'') + ' ' + (a.hora||'');
    const kb = (b.fecha||'') + ' ' + (b.hora||'');
    return kb.localeCompare(ka);
  });

  if(!elTablaCitas) return;
  if(!arr.length){
    elTablaCitas.innerHTML = `<tr><td colspan="5" style="color:#64748b;font-size:13px;">No hay citas para mostrar.</td></tr>`;
    return;
  }

  elTablaCitas.innerHTML = arr.map(c=>{
    const m = getMascota(c.mascotaId);
    const t = getTutor(m?.tutorId);
    const fecha = `${fmtDateShort(c.fecha)} ${c.hora||''}`.trim();
    const pill = `<span class="pill ${c.estado==='Pendiente'?'pill-warn':c.estado==='En consulta'?'pill-info':c.estado==='Finalizada'?'pill-ok':'pill-muted'}">${escapeHtml(c.estado||'')}</span>`;
    return `
      <tr>
        <td>${escapeHtml(fecha)}</td>
        <td><strong>${escapeHtml(m?.nombre||'')}</strong><div style="font-size:12px;color:#64748b;">${escapeHtml(t?.nombre||'')}</div></td>
        <td>${escapeHtml(c.motivo||'')}</td>
        <td>${pill}</td>
        <td style="white-space:nowrap;">
          <button class="btn btn-soft" data-act="edit" data-id="${c.id}">Editar</button>
          <button class="btn btn-outline" data-act="att" data-id="${c.id}">Atender</button>
          <button class="btn btn-outline" data-act="del" data-id="${c.id}">Borrar</button>
        </td>
      </tr>
    `;
  }).join('');

  elTablaCitas.querySelectorAll('button[data-act]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const act = btn.dataset.act;
      const cid = btn.dataset.id;
      const c = (state.citas||[]).find(x=>x.id===cid);
      if(!c) return;

      if(act==='edit'){
        EDIT_CITA_ID = c.id;
        if(elCitMascota) elCitMascota.value = c.mascotaId || '';
        elCitFecha.value = c.fecha || todayISO();
        elCitHora.value = c.hora || '';
        elCitMotivo.value = c.motivo || '';
        elCitVet.value = c.vet || '';
        elCitEstado.value = c.estado || 'Pendiente';
        elCitNotas.value = c.notas || '';
        elBtnGuardarCita.textContent = 'Guardar cambios';
        return;
      }

      if(act==='att'){
        // Abrir expediente, precargar la cita
        gotoPage('expediente');
        setTimeout(()=>{
          const mSel = document.getElementById('expMascota');
          const f = document.getElementById('expFecha');
          const tipo = document.getElementById('expTipo');
          const mot = document.getElementById('expMotivo');
          if(mSel){ mSel.value = c.mascotaId; mSel.dispatchEvent(new Event('change')); }
          if(f){ f.value = c.fecha || todayISO(); }
          if(tipo){ tipo.value = 'Consulta'; }
          if(mot){ mot.value = c.motivo || ''; }
          // guardar contexto
          window.__CITA_EN_ATENCION__ = c.id;
        }, 80);
        return;
      }

      if(act==='del'){
        if(confirm('¿Borrar cita?')){
          state.citas = (state.citas||[]).filter(x=>x.id!==cid);
          saveState();
          renderCitas();
        }
      }
    });
  });
}

elCitBuscar?.addEventListener('input', renderCitas);
elCitFiltroEstado?.addEventListener('change', renderCitas);
elBtnIrHoy?.addEventListener('click', ()=>{
  elCitBuscar.value = '';
  elCitFiltroEstado.value = '';
  // ordenar y resaltar? solo recarga
  renderCitas();
});

elBtnGuardarCita?.addEventListener('click', ()=>{
  const mascotaId = elCitMascota?.value || '';
  if(!mascotaId){ alert('Selecciona una mascota.'); return; }
  const fecha = elCitFecha.value || todayISO();
  const motivo = (elCitMotivo.value||'').trim();
  if(!motivo){ alert('Escribe el motivo.'); return; }

  const payload = {
    id: EDIT_CITA_ID || id('cit'),
    mascotaId,
    fecha,
    hora: elCitHora.value || '',
    motivo,
    vet: (elCitVet.value||'').trim(),
    estado: elCitEstado.value || 'Pendiente',
    notas: (elCitNotas.value||'').trim(),
    createdAt: Date.now()
  };

  const arr = state.citas || [];
  const idx = arr.findIndex(x=>x.id===payload.id);
  if(idx>=0) arr[idx] = Object.assign(arr[idx], payload);
  else arr.push(payload);

  state.citas = arr;
  saveState();
  limpiarCitaForm();
  renderCitas();
});

elBtnLimpiarCita?.addEventListener('click', limpiarCitaForm);

// ---------------------------
// EXPEDIENTE / HOJA CLÍNICA
// ---------------------------
let EDIT_EXP_ID = null;

const elExpMascota = document.getElementById('expMascota');
const elExpFecha = document.getElementById('expFecha');
const elExpTipo = document.getElementById('expTipo');
const elExpMotivo = document.getElementById('expMotivo');
const elExpDx = document.getElementById('expDx');
const elExpTx = document.getElementById('expTx');
const elExpProx = document.getElementById('expProx');
const elExpNotas = document.getElementById('expNotas');
const elExpBuscar = document.getElementById('expBuscar');
const elTablaExpediente = document.getElementById('tablaExpediente');
const elBtnGuardarNotaClinica = document.getElementById('btnGuardarNotaClinica');
const elBtnLimpiarNotaClinica = document.getElementById('btnLimpiarNotaClinica');
const elBtnPasarAVentas = document.getElementById('btnPasarAVentas');

function limpiarExpForm(){
  EDIT_EXP_ID = null;
  elExpFecha.value = todayISO();
  elExpTipo.value = 'Consulta';
  elExpMotivo.value = '';
  elExpDx.value = '';
  elExpTx.value = '';
  elExpProx.value = '';
  elExpNotas.value = '';
  elBtnGuardarNotaClinica.textContent = 'Guardar nota clínica';
  window.__CITA_EN_ATENCION__ = null;
}

function renderExpediente(){
  // poblar select de mascotas
  if(elExpMascota){
    const __prevMascota = elExpMascota.value;
    const arr = (state.mascotas||[]).slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
    elExpMascota.innerHTML = arr.length ? arr.map(m=>{
      const t = getTutor(m.tutorId);
      return `<option value="${m.id}">${escapeHtml(m.nombre||'')} · ${escapeHtml(t?.nombre||'')}</option>`;
    }).join('') : '<option value="">Primero crea una mascota</option>';
    // mantener selección actual si existe (evita que se reseteé al primer paciente)
    if(__prevMascota){
      const __exists = Array.from(elExpMascota.options).some(o=>o.value===__prevMascota);
      if(__exists) elExpMascota.value = __prevMascota;
    }
  }

  const mascotaId = elExpMascota?.value || '';
  const q = (elExpBuscar?.value||'').trim().toLowerCase();
  let arr = (state.expediente||[]).filter(e=>e.mascotaId===mascotaId);

  if(q){
    arr = arr.filter(e=>{
      const blob = `${e.motivo||''} ${e.dx||''} ${e.tx||''}`.toLowerCase();
      return blob.includes(q);
    });
  }

  arr.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));

  if(!elTablaExpediente) return;
  if(!arr.length){
    elTablaExpediente.innerHTML = `<tr><td colspan="5" style="color:#64748b;font-size:13px;">Sin notas clínicas para este paciente.</td></tr>`;
  }else{
    elTablaExpediente.innerHTML = arr.map(e=>{
      return `
        <tr>
          <td>${escapeHtml(fmtDateShort(e.fecha))}</td>
          <td>${escapeHtml(e.tipo||'')}</td>
          <td>${escapeHtml((e.dx||'').slice(0,40))}${(e.dx||'').length>40?'…':''}</td>
          <td>${escapeHtml(e.prox||'')}</td>
          <td style="white-space:nowrap;">
            <button class="btn btn-soft" data-act="edit" data-id="${e.id}">Editar</button>
            <button class="btn btn-outline" data-act="copy" data-id="${e.id}">Copiar receta</button>
            <button class="btn btn-outline" data-act="del" data-id="${e.id}">Borrar</button>
          </td>
        </tr>
      `;
    }).join('');

    elTablaExpediente.querySelectorAll('button[data-act]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const act = btn.dataset.act;
        const eid = btn.dataset.id;
        const e = (state.expediente||[]).find(x=>x.id===eid);
        if(!e) return;

        if(act==='edit'){
          EDIT_EXP_ID = e.id;
          elExpMascota.value = e.mascotaId;
          elExpFecha.value = e.fecha || todayISO();
          elExpTipo.value = e.tipo || 'Consulta';
          elExpMotivo.value = e.motivo || '';
          elExpDx.value = e.dx || '';
          elExpTx.value = e.tx || '';
          elExpProx.value = e.prox || '';
          elExpNotas.value = e.notas || '';
          elBtnGuardarNotaClinica.textContent = 'Guardar cambios';
          return;
        }

        if(act==='copy'){
          const texto = `RECETA / TRATAMIENTO
Paciente: ${getMascota(e.mascotaId)?.nombre||''}
Fecha: ${e.fecha||''}

Diagnóstico:
${e.dx||''}

Tratamiento:
${e.tx||''}

Próxima revisión: ${e.prox||''}`;
          navigator.clipboard?.writeText(texto);
          alert('Receta copiada al portapapeles ✅');
          return;
        }

        if(act==='del'){
          if(confirm('¿Borrar nota clínica?')){
            state.expediente = (state.expediente||[]).filter(x=>x.id!==eid);
            saveState();
            renderExpediente();
          }
        }
      });
    });
  }

  // defaults al entrar
  if(!elExpFecha.value) elExpFecha.value = todayISO();
}

elExpMascota?.addEventListener('change', ()=>{
  limpiarExpForm();
  renderExpediente();
});
elExpBuscar?.addEventListener('input', renderExpediente);

elBtnGuardarNotaClinica?.addEventListener('click', ()=>{
  const mascotaId = elExpMascota?.value || '';
  if(!mascotaId){ alert('Selecciona un paciente.'); return; }

  const fecha = elExpFecha.value || todayISO();
  const motivo = (elExpMotivo.value||'').trim();
  const dx = (elExpDx.value||'').trim();
  const tx = (elExpTx.value||'').trim();

  if(!motivo && !dx && !tx){
    alert('Escribe al menos motivo, diagnóstico o tratamiento.');
    return;
  }

  const m = getMascota(mascotaId);
  const payload = {
    id: EDIT_EXP_ID || id('exp'),
    mascotaId,
    tutorId: m?.tutorId || '',
    citaId: window.__CITA_EN_ATENCION__ || '',
    fecha,
    tipo: elExpTipo.value || 'Consulta',
    motivo,
    dx,
    tx,
    prox: elExpProx.value || '',
    notas: (elExpNotas.value||'').trim(),
    createdAt: Date.now()
  };

  const arr = state.expediente || [];
  const idx = arr.findIndex(x=>x.id===payload.id);
  if(idx>=0) arr[idx] = Object.assign(arr[idx], payload);
  else arr.push(payload);

  state.expediente = arr;

  // Si venía de una cita, marcarla como finalizada automáticamente
  if(payload.citaId){
    const ci = (state.citas||[]).findIndex(c=>c.id===payload.citaId);
    if(ci>=0){
      state.citas[ci].estado = 'Finalizada';
    }
  }

  saveState();
  limpiarExpForm();
  renderExpediente();
  renderCitas();
});

elBtnLimpiarNotaClinica?.addEventListener('click', limpiarExpForm);

elBtnPasarAVentas?.addEventListener('click', ()=>{
  const mascotaId = elExpMascota?.value || '';
  const m = getMascota(mascotaId);
  const t = getTutor(m?.tutorId);
  if(!m || !t){ alert('Selecciona un paciente con tutor.'); return; }

  // precargar selects de Ventas
  window.__VENTAS_PRELOAD__ = { tutorId: t.id, mascotaId: m.id };
  gotoPage('ventas');
});

// ---------------------------
// Selectores globales para cruzar módulos
// ---------------------------
function refreshAllSelectors(){
  // Ventas
  if(typeof fillTutorSelect === 'function') fillTutorSelect();
  if(typeof fillMascotaSelectForTutor === 'function') fillMascotaSelectForTutor();
  // Mascotas/Citas/Expediente
  if(typeof renderMascotas === 'function') renderMascotas();
  if(typeof renderCitas === 'function') renderCitas();
  if(typeof renderExpediente === 'function') renderExpediente();
}


// ---------------------------
// HISTORIAL (AVANZADO)
// ---------------------------
const elHistDesde   = document.getElementById('histDesde');
const elHistHasta   = document.getElementById('histHasta');
const elHistForma   = document.getElementById('histFormaPago');
const elHistCliente = document.getElementById('histCliente');
const elHistTabla   = document.getElementById('historialTabla');
const elHistResumen = document.getElementById('historialResumen');
const elBtnHistLimpiar    = document.getElementById('btnHistLimpiar');
const elBtnHistExportCsv  = document.getElementById('btnHistExportCsv');
const elBtnHistExportPdf  = document.getElementById('btnHistExportPdf');

function getVentasFiltradas(){
  let arr = state.ventas.slice();
  const dDesde = elHistDesde.value;
  const dHasta = elHistHasta.value;
  const forma  = elHistForma.value;
  const cliQ   = elHistCliente.value.trim().toLowerCase();

  if(dDesde){
    arr = arr.filter(v=> v.fechaISO.slice(0,10) >= dDesde);
  }
  if(dHasta){
    arr = arr.filter(v=> v.fechaISO.slice(0,10) <= dHasta);
  }
  if(forma){
    arr = arr.filter(v=> v.formaPago === forma);
  }
  if(cliQ){
    arr = arr.filter(v=> (v.cliente||'').toLowerCase().includes(cliQ));
  }
  return arr;
}

function renderHistorial(){
  const ventas = getVentasFiltradas();
  elHistTabla.innerHTML='';
  if(!ventas.length){
    const tr=document.createElement('tr');
    const td=document.createElement('td');
    td.colSpan=6;td.style.textAlign='center';td.style.color='#9ca3af';
    td.textContent='Sin ventas para los filtros seleccionados.';
    tr.appendChild(td);elHistTabla.appendChild(tr);
    elHistResumen.textContent='';
    return;
  }
  let total = 0;
  ventas.slice().reverse().forEach(v=>{
    total += v.total;
    const tr=document.createElement('tr');
    const fechaCorta = v.fechaTexto;
    const tdId = document.createElement('td'); tdId.textContent = v.id;
    const tdFecha = document.createElement('td'); tdFecha.textContent = fechaCorta;
    const tdCli = document.createElement('td'); tdCli.textContent = v.cliente || 'Sin cliente';
    const tdPago = document.createElement('td'); tdPago.textContent = v.formaPago;
    const tdTotal = document.createElement('td'); tdTotal.textContent = money(v.total);
    const tdAcc = document.createElement('td'); tdAcc.style.whiteSpace='nowrap';

    const btnVer = document.createElement('button');
    btnVer.className='qty-btn'; btnVer.textContent='👁';
    btnVer.title='Ver detalle';
    btnVer.addEventListener('click',()=>{
      const txt = buildTicketText(v);
      alert(txt);
    });

    const btnReimp = document.createElement('button');
    btnReimp.className='qty-btn'; btnReimp.textContent='🖨';
    btnReimp.title='Reimprimir ticket';
    btnReimp.addEventListener('click',()=>printTicket(v));

    tdAcc.appendChild(btnVer);
    tdAcc.appendChild(btnReimp);

    tr.appendChild(tdId);
    tr.appendChild(tdFecha);
    tr.appendChild(tdCli);
    tr.appendChild(tdPago);
    tr.appendChild(tdTotal);
    tr.appendChild(tdAcc);
    elHistTabla.appendChild(tr);
  });
  elHistResumen.textContent = `Mostrando ${ventas.length} venta(s) · Total: ${money(total)}`;
}

function exportHistorialCsv(){
  const ventas = getVentasFiltradas();
  if(!ventas.length){
    alert('No hay ventas para exportar con los filtros actuales.');
    return;
  }
  const header = ['Ticket','Fecha','Cliente','FormaPago','Subtotal','Descuento','Extra','IVA','Total','Notas'];
  const rows = ventas.map(v=>[
    v.id,
    v.fechaTexto,
    v.cliente || '',
    v.formaPago || '',
    v.subtotal.toFixed(2),
    v.descMonto.toFixed(2),
    v.extraMonto.toFixed(2),
    v.ivaMonto.toFixed(2),
    v.total.toFixed(2),
    v.notas || ''
  ]);
  const csvLines = [
    header.join(','),
    ...rows.map(r=>r.map(v=>{
      const s = String(v ?? '');
      return '"'+s.replace(/"/g,'""')+'"';
    }).join(','))
  ];
  const blob = new Blob([csvLines.join('\n')],{type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'historial_ventas_farmacia_dp.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function exportHistorialPdf(){
  const ventas = getVentasFiltradas();
  if(!ventas.length){
    alert('No hay ventas para exportar con los filtros actuales.');
    return;
  }
  let html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
<title>Historial de ventas</title>
<style>
@page { size: A4; margin: 15mm; }
body{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:11px;color:#111827;margin:0;padding:0;}
h1{font-size:16px;margin-bottom:8px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th,td{border:1px solid #e5e7eb;padding:4px 6px;text-align:left;}
th{background:#f3f4f6;}
tr:nth-child(even){background:#f9fafb;}
</style>
</head><body>
<h1>Historial de ventas - ${state.config.negocio||'Farmacia DP'}</h1>
<table><thead><tr>
<th>Ticket</th><th>Fecha</th><th>Cliente</th><th>Pago</th><th>Subtotal</th><th>Desc</th><th>Extra</th><th>IVA</th><th>Total</th>
</tr></thead><tbody>`;
  ventas.forEach(v=>{
    html += `<tr>
<td>${v.id}</td>
<td>${v.fechaTexto}</td>
<td>${v.cliente||''}</td>
<td>${v.formaPago||''}</td>
<td>${v.subtotal.toFixed(2)}</td>
<td>${v.descMonto.toFixed(2)}</td>
<td>${v.extraMonto.toFixed(2)}</td>
<td>${v.ivaMonto.toFixed(2)}</td>
<td>${v.total.toFixed(2)}</td>
</tr>`;
  });
  html += `</tbody></table>
<script>
window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 600); };
<\/script>
</body></html>`;
  const w = window.open('','hist','width=900,height=700');
  if(!w){alert('No se pudo abrir ventana para PDF.');return;}
  w.document.open();w.document.write(html);w.document.close();
}

[elHistDesde, elHistHasta, elHistForma, elHistCliente].forEach(ctrl=>{
  ctrl.addEventListener('input',renderHistorial);
  ctrl.addEventListener('change',renderHistorial);
});

elBtnHistLimpiar.addEventListener('click',()=>{
  elHistDesde.value='';
  elHistHasta.value='';
  elHistForma.value='';
  elHistCliente.value='';
  renderHistorial();
});

elBtnHistExportCsv.addEventListener('click',exportHistorialCsv);
elBtnHistExportPdf.addEventListener('click',exportHistorialPdf);

// ---------------------------
// BODEGA – LOTES Y CADUCIDADES
// ---------------------------
const CADUCIDAD_ALERT_DAYS = 30;
let bodegaFilter = { search:'', onlySoon:false };
let bodegaUiInitialized = false;

function getAllLotesBodega(){
  ensureLotesStructure();
  const list = [];
  state.inventario.forEach(p=>{
    const totalBod = Number(p.stockBodega || 0);
    if(Array.isArray(p.lotes) && p.lotes.length){
      p.lotes.forEach(l=>{
        list.push({
          prodId: p.id,
          sku: p.sku,
          nombre: p.nombre,
          id: l.id,
          lote: l.lote || '',
          caducidad: l.caducidad || '',
          cantidad: Number(l.cantidad || 0) || 0,
          esLegacy: false
        });
      });
    }else if(totalBod>0){
      list.push({
        prodId: p.id,
        sku: p.sku,
        nombre: p.nombre,
        id: 'legacy-'+p.id,
        lote: 'SIN-LOTE',
        caducidad: '',
        cantidad: totalBod,
        esLegacy: true
      });
    }
  });
  return list;
}

function getLoteStatus(cadStr){
  if(!cadStr){
    return {status:'sinfecha', label:'Sin fecha', bg:'#f3f4f6', fg:'#111827', icon:'•'};
  }
  const hoy = new Date();
  const cad = new Date(cadStr+'T00:00:00');
  const diffMs = cad - hoy;
  const diffD = Math.floor(diffMs/ (1000*60*60*24));
  if(diffD < 0){
    return {status:'expired', label:'Caducado', bg:'#fee2e2', fg:'#b91c1c', icon:'⛔'};
  }
  if(diffD <= CADUCIDAD_ALERT_DAYS){
    return {status:'alert', label:`Por caducar (${diffD} d)`, bg:'#fef3c7', fg:'#92400e', icon:'⚠️'};
  }
  return {status:'ok', label:`OK (${diffD} d)`, bg:'#dcfce7', fg:'#166534', icon:'✅'};
}

function recalcStockBodegaProd(prod){
  if(!Array.isArray(prod.lotes) || !prod.lotes.length){
    // si no hay lotes, stockBodega queda como está (legacy)
    return;
  }
  prod.stockBodega = prod.lotes.reduce((a,l)=>a + (Number(l.cantidad || 0)||0), 0);
}

function initBodegaUI(){
  if(bodegaUiInitialized) return;
  const pageBodega = document.getElementById('page-bodega');
  pageBodega.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `
    <div class="card-title">Bodega</div>
    <div class="card-sub">Control de lotes, caducidades y surtidos a piso.</div>

    <div class="ventas-filtros" style="margin-top:10px;">
      <input id="bodegaSearch" class="input" placeholder="🔍 Buscar por nombre o SKU">
      <button class="btn btn-soft" id="bodegaBtnVerTodo">Ver todo</button>
      <button class="btn btn-outline" id="bodegaBtnPorCaducar">Por caducar</button>
      <button class="btn btn-outline" id="bodegaBtnExportCsv">Excel</button>
      <button class="btn btn-outline" id="bodegaBtnExportPdf">PDF</button>
    </div>

    <div class="grid" style="grid-template-columns:1.1fr 1.9fr;margin-top:10px;">
      <div>
        <div class="field-label">Agregar lote a bodega</div>
        <div class="field-label" style="margin-top:6px;">Producto</div>
        <select id="bodegaProdSelect" class="select"></select>
        <div class="field-label" style="margin-top:6px;">Lote</div>
        <input id="bodegaLote" class="input">
        <div class="field-label" style="margin-top:6px;">Caducidad</div>
        <input id="bodegaCad" type="date" class="input">
        <div class="field-label" style="margin-top:6px;">Cantidad</div>
        <input id="bodegaCant" type="number" min="1" class="input">
        <button class="btn btn-primary" style="margin-top:8px;" id="bodegaBtnAgregar">Guardar lote</button>
      </div>
      <div>
        <div class="field-label">Lotes en bodega</div>
        <div style="margin-top:6px;max-height:380px;overflow:auto;">
          <table class="inv-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Producto</th>
                <th>Lote</th>
                <th>Caducidad</th>
                <th>Cant</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="bodegaTabla"></tbody>
          </table>
        </div>
        <p id="bodegaResumen" style="font-size:12px;color:#64748b;margin-top:6px;"></p>
      </div>
    </div>
  `;
  pageBodega.appendChild(card);

  // Referencias y eventos
  const inputSearch = document.getElementById('bodegaSearch');
  const btnVerTodo = document.getElementById('bodegaBtnVerTodo');
  const btnPorCad = document.getElementById('bodegaBtnPorCaducar');
  const btnCsv = document.getElementById('bodegaBtnExportCsv');
  const btnPdf = document.getElementById('bodegaBtnExportPdf');
  const selProd = document.getElementById('bodegaProdSelect');
  const inpLote = document.getElementById('bodegaLote');
  const inpCad = document.getElementById('bodegaCad');
  const inpCant = document.getElementById('bodegaCant');
  const btnAgregar = document.getElementById('bodegaBtnAgregar');

  inputSearch.addEventListener('input',()=>{
    bodegaFilter.search = inputSearch.value;
    renderBodegaTabla();
  });
  btnVerTodo.addEventListener('click',()=>{
    bodegaFilter.onlySoon = false;
    renderBodegaTabla();
  });
  btnPorCad.addEventListener('click',()=>{
    bodegaFilter.onlySoon = true;
    renderBodegaTabla();
  });
  btnCsv.addEventListener('click',exportBodegaCsv);
  btnPdf.addEventListener('click',exportBodegaPdf);

  btnAgregar.addEventListener('click',()=>{
    const prodId = selProd.value;
    const lote = inpLote.value.trim() || 'SIN-LOTE';
    const cad = inpCad.value;
    const cant = Number(inpCant.value)||0;
    if(!prodId){alert('Selecciona un producto.');return;}
    if(cant<=0){alert('Cantidad debe ser mayor a 0.');return;}
    const prod = state.inventario.find(p=>p.id===prodId);
    if(!prod){alert('Producto no encontrado.');return;}
    if(!Array.isArray(prod.lotes)) prod.lotes = [];
    const idLote = 'L'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    prod.lotes.push({
      id:idLote,
      lote,
      caducidad:cad,
      cantidad:cant
    });
    prod.stockBodega = Number(prod.stockBodega||0) + cant;
    saveState();
    renderInventario();
    renderBodegaTabla();
    inpLote.value='';
    inpCad.value='';
    inpCant.value='';
    alert('Lote agregado a bodega.');
  });

  bodegaUiInitialized = true;
}

// Rellena el select de producto en bodega
function fillBodegaProductos(){
  const selProd = document.getElementById('bodegaProdSelect');
  if(!selProd) return;
  selProd.innerHTML='';
  const opt = document.createElement('option');
  opt.value='';opt.textContent='Selecciona producto';
  selProd.appendChild(opt);
  state.inventario.forEach(p=>{
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = `${p.sku} · ${p.nombre}`;
    selProd.appendChild(o);
  });
}

function surtirDesdeLote(loteId, cantidad){
  ensureLotesStructure();
  for(const p of state.inventario){
    // buscar en lotes "normales"
    if(Array.isArray(p.lotes)){
      const l = p.lotes.find(lo=>lo.id===loteId);
      if(l){
        const max = Number(l.cantidad||0);
        const qty = Math.min(cantidad, max);
        l.cantidad = max - qty;
        if(l.cantidad<=0){
          p.lotes = p.lotes.filter(lo=>lo.id!==loteId);
        }
        p.stockBodega = Math.max(0, Number(p.stockBodega||0) - qty);
        p.stockPiso = Number(p.stockPiso||0) + qty;
        saveState();
        renderInventario();
        renderBodegaTabla();
        return;
      }
    }
    // legacy
    if(('legacy-'+p.id)===loteId){
      const max = Number(p.stockBodega||0);
      const qty = Math.min(cantidad, max);
      p.stockBodega = max - qty;
      p.stockPiso = Number(p.stockPiso||0) + qty;
      saveState();
      renderInventario();
      renderBodegaTabla();
      return;
    }
  }
}

function borrarLote(loteId){
  ensureLotesStructure();
  for(const p of state.inventario){
    if(Array.isArray(p.lotes)){
      const l = p.lotes.find(lo=>lo.id===loteId);
      if(l){
        const cant = Number(l.cantidad||0);
        p.lotes = p.lotes.filter(lo=>lo.id!==loteId);
        p.stockBodega = Math.max(0, Number(p.stockBodega||0) - cant);
        saveState();
        renderInventario();
        renderBodegaTabla();
        return;
      }
    }
    if(('legacy-'+p.id)===loteId){
      if(!confirm('Este lote representa todo el stock de bodega sin lote. ¿Borrar todo ese stock?')) return;
      p.stockBodega = 0;
      saveState();
      renderInventario();
      renderBodegaTabla();
      return;
    }
  }
}

function renderBodegaTabla(){
  const tbody = document.getElementById('bodegaTabla');
  const resumen = document.getElementById('bodegaResumen');
  if(!tbody || !resumen) return;
  let lotes = getAllLotesBodega();
  const q = bodegaFilter.search.trim().toLowerCase();
  if(q){
    lotes = lotes.filter(l =>
      (l.nombre||'').toLowerCase().includes(q) ||
      (l.sku||'').toLowerCase().includes(q)
    );
  }
  // filtrar por caducidad
  if(bodegaFilter.onlySoon){
    lotes = lotes.filter(l=>{
      const info = getLoteStatus(l.caducidad);
      return info.status==='alert' || info.status==='expired';
    });
  }

  // ordenar por fecha cercana
  lotes.sort((a,b)=>{
    const ca = a.caducidad || '9999-12-31';
    const cb = b.caducidad || '9999-12-31';
    if(ca<cb) return -1;
    if(ca>cb) return 1;
    return 0;
  });

  tbody.innerHTML='';
  if(!lotes.length){
    const tr=document.createElement('tr');
    const td=document.createElement('td');
    td.colSpan=7;td.style.textAlign='center';td.style.color='#9ca3af';
    td.textContent='Sin lotes en bodega para los filtros seleccionados.';
    tr.appendChild(td);tbody.appendChild(tr);
    resumen.textContent='';
    return;
  }

  let totalPzas = 0;
  lotes.forEach(l=>{
    totalPzas += l.cantidad;
    const info = getLoteStatus(l.caducidad);
    const tr=document.createElement('tr');
    tr.style.backgroundColor = info.bg;
    tr.style.color = info.fg;

    const tdSku=document.createElement('td');tdSku.textContent=l.sku;
    const tdNom=document.createElement('td');tdNom.textContent=l.nombre;
    const tdLote=document.createElement('td');tdLote.textContent=l.lote || 'SIN-LOTE';
    const tdCad=document.createElement('td');tdCad.textContent=l.caducidad || '-';
    const tdCant=document.createElement('td');tdCant.textContent=l.cantidad;
    const tdEst=document.createElement('td');tdEst.textContent=`${info.icon} ${info.label}`;
    const tdAcc=document.createElement('td');tdAcc.style.whiteSpace='nowrap';

    const btnSurtir=document.createElement('button');
    btnSurtir.className='qty-btn';
    btnSurtir.textContent='↗';
    btnSurtir.title='Surtir a piso';
    btnSurtir.addEventListener('click',()=>{
      const max = l.cantidad;
      const resp = prompt(`¿Cuántas piezas surtir a piso? (máx ${max})`, String(max));
      const qty = Number(resp||'0');
      if(!qty || qty<=0) return;
      if(qty>max){alert('No puedes surtir más de lo que hay en el lote.');return;}
      surtirDesdeLote(l.id, qty);
    });

    const btnDel=document.createElement('button');
    btnDel.className='qty-btn';
    btnDel.style.background='#fee2e2';
    btnDel.textContent='🗑';
    btnDel.title='Borrar lote';
    btnDel.addEventListener('click',()=>{
      if(!confirm('¿Borrar este lote de bodega?')) return;
      borrarLote(l.id);
    });

    tdAcc.appendChild(btnSurtir);
    tdAcc.appendChild(btnDel);

    tr.appendChild(tdSku);
    tr.appendChild(tdNom);
    tr.appendChild(tdLote);
    tr.appendChild(tdCad);
    tr.appendChild(tdCant);
    tr.appendChild(tdEst);
    tr.appendChild(tdAcc);
    tbody.appendChild(tr);
  });

  resumen.textContent = `Lotes mostrados: ${lotes.length} · Piezas totales en bodega (en estos lotes): ${totalPzas}`;
}

function exportBodegaCsv(){
  const lotes = getAllLotesBodega();
  if(!lotes.length){
    alert('No hay lotes en bodega para exportar.');
    return;
  }
  const header = ['SKU','Nombre','Lote','Caducidad','Cantidad','Estado'];
  const rows = lotes.map(l=>{
    const info = getLoteStatus(l.caducidad);
    return [
      l.sku,
      l.nombre,
      l.lote || 'SIN-LOTE',
      l.caducidad || '',
      l.cantidad,
      info.label
    ];
  });
  const csvLines = [
    header.join(','),
    ...rows.map(r=>r.map(v=>{
      const s = String(v ?? '');
      return '"'+s.replace(/"/g,'""')+'"';
    }).join(','))
  ];
  const blob = new Blob([csvLines.join('\n')],{type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'bodega_lotes_farmacia_dp.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function exportBodegaPdf(){
  const lotes = getAllLotesBodega();
  if(!lotes.length){
    alert('No hay lotes en bodega para exportar.');
    return;
  }
  let html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
<title>Control de caducidades - Bodega</title>
<style>
@page { size: A4; margin: 15mm; }
body{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:11px;color:#111827;margin:0;padding:0;}
h1{font-size:16px;margin-bottom:8px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th,td{border:1px solid #e5e7eb;padding:4px 6px;text-align:left;}
th{background:#f3f4f6;}
tr:nth-child(even){background:#f9fafb;}
</style>
</head><body>
<h1>Control de caducidades - ${state.config.negocio||'Farmacia DP'}</h1>
<table><thead><tr>
<th>SKU</th><th>Producto</th><th>Lote</th><th>Caducidad</th><th>Cantidad</th><th>Estado</th>
</tr></thead><tbody>`;
  lotes.forEach(l=>{
    const info = getLoteStatus(l.caducidad);
    html += `<tr>
<td>${l.sku}</td>
<td>${l.nombre}</td>
<td>${l.lote||'SIN-LOTE'}</td>
<td>${l.caducidad||''}</td>
<td>${l.cantidad}</td>
<td>${info.label}</td>
</tr>`;
  });
  html += `</tbody></table>
<script>
window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 600); };
<\/script>
</body></html>`;
  const w = window.open('','bodega','width=900,height=700');
  if(!w){alert('No se pudo abrir ventana para PDF.');return;}
  w.document.open();w.document.write(html);w.document.close();
}

function renderBodega(){
  ensureLotesStructure();
  initBodegaUI();
  fillBodegaProductos();
  renderBodegaTabla();
}

  // ---------------------------
  // REPORTES avanzados
  // ---------------------------
  const elReportesResumen = document.getElementById('reportesResumen');
  const elRepDesde       = document.getElementById('repDesde');
  const elRepHasta       = document.getElementById('repHasta');
  const elRepFormaPago   = document.getElementById('repFormaPago');
  const elRepChartDias   = document.getElementById('repChartDias');
  const elRepChartPagos  = document.getElementById('repChartPagos');
  const elRepLegendPagos = document.getElementById('repLegendPagos');
  const elRepTopProductos = document.getElementById('repTopProductos');
  const btnRepHoy        = document.getElementById('btnRepHoy');
  const btnRepMes        = document.getElementById('btnRepMes');
  const btnRepTodo       = document.getElementById('btnRepTodo');

  // Filtro base de reportes (se apoya en state.ventas)
  function getVentasPeriodo() {
    let arr = state.ventas.slice();

    const dDesde = elRepDesde.value;
    const dHasta = elRepHasta.value;
    const forma  = elRepFormaPago.value;

    if (dDesde) {
      arr = arr.filter(v => v.fechaISO.slice(0, 10) >= dDesde);
    }
    if (dHasta) {
      arr = arr.filter(v => v.fechaISO.slice(0, 10) <= dHasta);
    }
    if (forma) {
      arr = arr.filter(v => v.formaPago === forma);
    }
    return arr;
  }

  function renderReportes() {
    const ventas = getVentasPeriodo();
    const total = ventas.reduce((a, v) => a + v.total, 0);
    const tickets = ventas.length;
    const iva = ventas.reduce((a, v) => a + (v.ivaMonto || 0), 0);
    const descuentos = ventas.reduce((a, v) => a + (v.descMonto || 0), 0);
    const promedio = tickets ? total / tickets : 0;

    const totalHistorico = state.ventas.reduce((a, v) => a + v.total, 0);
    const ticketsHistorico = state.ventas.length;

    // KPIs en el contenedor reportesResumen (reutilizamos estilos de dashboard)
    elReportesResumen.innerHTML = `
      <div class="dash-grid">
        <div class="kpi-card">
          <div class="kpi-label">Total periodo</div>
          <div class="kpi-value">${money(total)}</div>
          <div class="kpi-extra">${tickets} tickets</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Ticket promedio</div>
          <div class="kpi-value">${money(promedio)}</div>
          <div class="kpi-extra">Con base en el filtro actual</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">IVA en periodo</div>
          <div class="kpi-value">${money(iva)}</div>
          <div class="kpi-extra">Descuentos: ${money(descuentos)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Histórico general</div>
          <div class="kpi-value">${money(totalHistorico)}</div>
          <div class="kpi-extra">${ticketsHistorico} tickets acumulados</div>
        </div>
      </div>
    `;

    // --- Gráfica: ventas por día ---
    elRepChartDias.innerHTML = '';
    if (!ventas.length) {
      const p = document.createElement('p');
      p.style.fontSize = '12px';
      p.style.color = '#6b7280';
      p.textContent = 'Sin ventas para los filtros seleccionados.';
      elRepChartDias.appendChild(p);

      elRepChartPagos.innerHTML = '';
      elRepLegendPagos.innerHTML = '';
      elRepTopProductos.innerHTML = '';
      return;
    }

    // Agrupar por día
    const mapaDias = {};
    ventas.forEach(v => {
      const d = v.fechaISO.slice(0, 10); // YYYY-MM-DD
      mapaDias[d] = (mapaDias[d] || 0) + v.total;
    });
    const diasOrdenados = Object.keys(mapaDias).sort();
    const datosDias = diasOrdenados.map(d => ({
      fecha: d.slice(5), // MM-DD
      total: mapaDias[d]
    }));
    const maxDia = Math.max(...datosDias.map(d => d.total), 1);

    datosDias.forEach(d => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      const lbl = document.createElement('div');
      lbl.className = 'bar-label';
      lbl.textContent = d.fecha;
      const track = document.createElement('div');
      track.className = 'bar-track';
      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = (d.total / maxDia * 100) + '%';
      track.appendChild(fill);
      row.appendChild(lbl);
      row.appendChild(track);
      elRepChartDias.appendChild(row);
    });

    // --- Gráfica: formas de pago ---
    const pagos = { Efectivo: 0, Tarjeta: 0, Transferencia: 0, Mixto: 0 };
    ventas.forEach(v => {
      if (pagos[v.formaPago] != null) {
        pagos[v.formaPago] += v.total;
      }
    });
    elRepChartPagos.innerHTML = '';
    elRepLegendPagos.innerHTML = '';
    const totalPagos = Object.values(pagos).reduce((a, v) => a + v, 0) || 1;

    Object.entries(pagos).forEach(([medio, valor]) => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      const lbl = document.createElement('div');
      lbl.className = 'bar-label';
      lbl.textContent = medio;
      const track = document.createElement('div');
      track.className = 'bar-track';
      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = (valor / totalPagos * 100) + '%';
      track.appendChild(fill);
      row.appendChild(lbl);
      row.appendChild(track);
      elRepChartPagos.appendChild(row);

      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.textContent = `${medio}: ${money(valor)}`;
      elRepLegendPagos.appendChild(pill);
    });

    // --- Top productos (por total de venta) ---
    const mapaProd = {};
    ventas.forEach(v => {
      (v.items || []).forEach(it => {
        const key = it.nombre || it.sku || 'SIN NOMBRE';
        if (!mapaProd[key]) {
          mapaProd[key] = { nombre: key, cant: 0, total: 0 };
        }
        mapaProd[key].cant += it.cant || 0;
        mapaProd[key].total += (it.cant || 0) * (it.precio || 0);
      });
    });

    const listaProd = Object.values(mapaProd)
      .sort((a, b) => b.total - a.total)
      .slice(0, 15);

    elRepTopProductos.innerHTML = '';
    listaProd.forEach(p => {
      const tr = document.createElement('tr');
      const tdNom = document.createElement('td');
      tdNom.textContent = p.nombre;
      const tdCant = document.createElement('td');
      tdCant.textContent = p.cant;
      const tdTotal = document.createElement('td');
      tdTotal.textContent = money(p.total);
      tr.appendChild(tdNom);
      tr.appendChild(tdCant);
      tr.appendChild(tdTotal);
      elRepTopProductos.appendChild(tr);
    });
  }

  // Listeners de filtros de reportes
  [elRepDesde, elRepHasta, elRepFormaPago].forEach(ctrl => {
    if (!ctrl) return;
    ctrl.addEventListener('input', renderReportes);
    ctrl.addEventListener('change', renderReportes);
  });

  if (btnRepHoy) {
    btnRepHoy.addEventListener('click', () => {
      const hoy = new Date().toISOString().slice(0, 10);
      elRepDesde.value = hoy;
      elRepHasta.value = hoy;
      renderReportes();
    });
  }
  if (btnRepMes) {
    btnRepMes.addEventListener('click', () => {
      const ahora = new Date();
      const y = ahora.getFullYear();
      const m = String(ahora.getMonth() + 1).padStart(2, '0');
      elRepDesde.value = `${y}-${m}-01`;
      // último día del mes
      const ultimoDia = new Date(y, ahora.getMonth() + 1, 0).getDate();
      elRepHasta.value = `${y}-${m}-${String(ultimoDia).padStart(2, '0')}`;
      renderReportes();
    });
  }
  if (btnRepTodo) {
    btnRepTodo.addEventListener('click', () => {
      elRepDesde.value = '';
      elRepHasta.value = '';
      elRepFormaPago.value = '';
      renderReportes();
    });
  } 

// ---------------------------
// CONFIG
// ---------------------------
const elCfgNegocio      = document.getElementById('cfgNegocio');
const elCfgRFC          = document.getElementById('cfgRFC');
const elCfgDireccion    = document.getElementById('cfgDireccion');
const elCfgTelefono     = document.getElementById('cfgTelefono');
const elCfgIva          = document.getElementById('cfgIva');
const elCfgMensaje      = document.getElementById('cfgMensaje');
const elBtnGuardarCfg   = document.getElementById('btnGuardarCfg');
const elBtnExportJson   = document.getElementById('btnExportJson');
const elInputImportJson = document.getElementById('inputImportJson');

function loadConfigForm(){
  elCfgNegocio.value   = state.config.negocio   || '';
  elCfgRFC.value       = state.config.rfc       || '';
  elCfgDireccion.value = state.config.direccion || '';
  elCfgTelefono.value  = state.config.telefono  || '';
  elCfgIva.value       = state.config.ivaDefault || 0;
  elCfgMensaje.value   = state.config.mensajeTicket || '';
}

elBtnGuardarCfg.addEventListener('click', () => {
  state.config.negocio       = elCfgNegocio.value.trim()   || 'Neural POS Veterinaria';
  state.config.rfc           = elCfgRFC.value.trim()       || '';
  state.config.direccion     = elCfgDireccion.value.trim() || '';
  state.config.telefono      = elCfgTelefono.value.trim()  || '';
  state.config.ivaDefault    = Number(elCfgIva.value) || 0;
  state.config.mensajeTicket = elCfgMensaje.value.trim() || '¡Gracias por su compra!';

  saveState();
  alert('Configuración guardada.');
});

elBtnExportJson.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state,null,2)], { type:'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = 'farmacia_dp_backup.json';
  a.click();
  URL.revokeObjectURL(url);
});

elInputImportJson.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(ev){
    try {
      const imported = JSON.parse(ev.target.result);
      state = Object.assign(state, imported);
      ensureLotesStructure();
      if (!Array.isArray(state.categorias) || !state.categorias.length){
        state.categorias = ['Original','Genérico','Controlado','Perfumería'];
      }
      saveState();
      alert('Backup restaurado. Recarga la página para aplicar todo.');
    } catch(err){
      alert('Error al importar JSON');
    }
  };
  reader.readAsText(file);
});

// ---------------------------
// DASHBOARD
// ---------------------------
const elDashKpis           = document.getElementById('dashKpis');
const elChart7dias         = document.getElementById('chart7dias');
const elChartPagos         = document.getElementById('chartPagos');
const elLegendPagos        = document.getElementById('legendPagos');
const elListaUltimasVentas = document.getElementById('listaUltimasVentas');
const elListaKardex        = document.getElementById('listaKardex');

// normaliza fecha a yyyy-mm-dd
function normalizeDate(str){
  if(!str) return null;
  const d = new Date(str);
  if(isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function sameDay(a,b){
  return a.getFullYear()===b.getFullYear()
      && a.getMonth()===b.getMonth()
      && a.getDate()===b.getDate();
}

function renderDashboard(){
  const hoy = new Date();
  const hoyDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const inicio7 = new Date(hoyDia);
  inicio7.setDate(hoyDia.getDate()-6);

  const tickets = (state.historial || []).map(t => {
    // distintos nombres posibles de fecha/total/forma de pago
    const fechaStr = t.fecha || t.fechaHora || t.fechaTicket || t.date;
    const fecha    = normalizeDate(fechaStr) || hoyDia;
    const total    = Number(t.total || t.totalVenta || t.monto || t.totalTicket || 0);
    const forma    = (t.formaPago || t.metodoPago || t.pago || '').toLowerCase();
    return {...t, _fecha:fecha, _total:total, _forma:forma};
  });

  let ventasHoy = 0, ticketsHoy = 0;
  let ventasMes = 0, ticketsMes = 0;
  let totalHist = 0, totalTickets = 0;

  const pagosHoy = {efectivo:0, tarjeta:0, transferencia:0, otros:0};
  const ventasPorDia = {};  // yyyy-mm-dd -> total

  tickets.forEach(t => {
    const f = t._fecha;
    const tot = t._total;
    if(!f || !isFinite(tot)) return;

    totalHist += tot;
    totalTickets++;

    // hoy
    if(sameDay(f, hoyDia)){
      ventasHoy += tot;
      ticketsHoy++;

      if(t._forma.includes('tar'))      pagosHoy.tarjeta       += tot;
      else if(t._forma.includes('trans')) pagosHoy.transferencia += tot;
      else if(t._forma.includes('efec'))  pagosHoy.efectivo      += tot;
      else                               pagosHoy.otros         += tot;
    }

    // mes actual
    if(f.getMonth()===hoyDia.getMonth() && f.getFullYear()===hoyDia.getFullYear()){
      ventasMes += tot;
      ticketsMes++;
    }

    // últimos 7 días
    if(f>=inicio7 && f<=hoyDia){
      const key = f.toISOString().slice(0,10);
      ventasPorDia[key] = (ventasPorDia[key]||0)+tot;
    }
  });

  // ----- KPIs -----
  const ticketProm = totalTickets ? totalHist/totalTickets : 0;
  elDashKpis.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">VENTAS HOY</div>
      <div class="kpi-value">${money(ventasHoy)}</div>
      <div class="kpi-extra">${ticketsHoy} tickets hoy</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">VENTAS ESTE MES</div>
      <div class="kpi-value">${money(ventasMes)}</div>
      <div class="kpi-extra">${ticketsMes} tickets en el mes</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">TICKET PROMEDIO</div>
      <div class="kpi-value">${money(ticketProm)}</div>
      <div class="kpi-extra">${totalTickets} tickets históricos</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">HISTÓRICO GENERAL</div>
      <div class="kpi-value">${money(totalHist)}</div>
      <div class="kpi-extra">Ventas totales en el sistema</div>
    </div>
  `;

  // ----- Ventas últimos 7 días -----
  const diasOrdenados = [];
  for(let i=0;i<7;i++){
    const d = new Date(inicio7);
    d.setDate(inicio7.getDate()+i);
    const key = d.toISOString().slice(0,10);
    diasOrdenados.push({
      label: `${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`,
      total: ventasPorDia[key] || 0
    });
  }
  if(diasOrdenados.every(d=>d.total===0)){
    elChart7dias.innerHTML = `<div class="chart-empty">Sin ventas en los últimos 7 días.</div>`;
  }else{
    elChart7dias.innerHTML = diasOrdenados.map(d=>`
      <div class="bar-row">
        <span class="bar-label">${d.label}</span>
        <div class="bar-bg">
          <div class="bar-fill" style="width:${Math.min(100, d.total===0?0:(d.total/Math.max(...diasOrdenados.map(x=>x.total)))*100)}%;"></div>
        </div>
        <span class="bar-value">${money(d.total)}</span>
      </div>
    `).join('');
  }

  // ----- Formas de pago hoy -----
  const totalPagosHoy = pagosHoy.efectivo + pagosHoy.tarjeta + pagosHoy.transferencia + pagosHoy.otros;
  if(!totalPagosHoy){
    elChartPagos.innerHTML  = `<div class="chart-empty">Sin ventas hoy.</div>`;
    elLegendPagos.innerHTML = '';
  }else{
    // solo armamos “donut” textual
    const entries = [
      {label:'Efectivo',       key:'efectivo'},
      {label:'Tarjeta',        key:'tarjeta'},
      {label:'Transferencia',  key:'transferencia'},
      {label:'Otros',          key:'otros'}
    ].filter(e => pagosHoy[e.key]>0);

    elChartPagos.innerHTML = `
      <div class="donut-text">
        ${entries.map(e=>{
          const pct = Math.round((pagosHoy[e.key]/totalPagosHoy)*100);
          return `<div class="donut-item"><span>${e.label}</span><strong>${pct}%</strong></div>`;
        }).join('')}
      </div>
    `;

    elLegendPagos.innerHTML = entries.map(e=>{
      return `<span class="donut-tag">${e.label}: ${money(pagosHoy[e.key])}</span>`;
    }).join('');
  }

  // ----- Últimas ventas -----
  if(!tickets.length){
    elListaUltimasVentas.innerHTML = `<div class="list-empty">Sin ventas registradas.</div>`;
  }else{
    const ultimas = [...tickets].sort((a,b)=>b._fecha-a._fecha).slice(0,5);
    elListaUltimasVentas.innerHTML = ultimas.map(t=>{
      const fechaTxt = t._fecha.toLocaleDateString('es-MX',{day:'2-digit',month:'2-digit'});
      return `
        <div class="list-row">
          <div>
            <div class="list-main">${money(t._total)}</div>
            <div class="list-sub">Ticket #${t.id || t.folio || '-'} · ${fechaTxt}</div>
          </div>
          <div class="list-right">${(t._forma || '').toUpperCase() || '---'}</div>
        </div>
      `;
    }).join('');
  }

  // ----- Kardex reciente (simple: últimos movimientos de inventario/bodega) -----
  const movs = (state.kardex || state.movimientos || []).slice(-5).reverse();
  if(!movs.length){
    elListaKardex.innerHTML = `<div class="list-empty">Sin movimientos recientes.</div>`;
  }else{
    elListaKardex.innerHTML = movs.map(m=>{
      const f = normalizeDate(m.fecha) || hoyDia;
      const fechaTxt = f.toLocaleDateString('es-MX',{day:'2-digit',month:'2-digit'});
      return `
        <div class="list-row">
          <div>
            <div class="list-main">${m.producto || m.sku || 'Producto'}</div>
            <div class="list-sub">${m.tipo || 'Movimiento'} · ${fechaTxt}</div>
          </div>
          <div class="list-right">${m.cantidad>0?`+${m.cantidad}`:m.cantidad || ''}</div>
        </div>
      `;
    }).join('');
  }
}

// ---------------------------
// Inicializar
// ---------------------------
elIvaPorc.value = state.config.ivaDefault || 0;
fillCategoriasSelect();
renderCatalog('');
paintCart();
renderDashboard();
renderTutores();
renderMascotas();
renderCitas();
renderExpediente();
renderHistorial();
renderReportes();
renderInventario();
renderBodega();
