/* modal.js — Piel Bendita
   Unifica: modal de producto + carrusel + carrito lateral + toast + accesibilidad.
   Requiere en el HTML los mismos IDs que ya usas:
   #modalProducto, #carouselTrack, #carouselDots, #prevBtn, #nextBtn,
   #modalNombre, #modalPrecio, #modalDescripcion, #modalDetalles, #modalBtnCarrito,
   #cartIcon, #cartBadge, #cartSidebar, #cartPanel, #cartSidebarItems,
   #sidebarSubtotal, #sidebarTotal, #toastPB.
*/
;(() => {
  // ===== Config =====
  const CART_KEY = 'carrito';
  const WHATSAPP = '5215560051446'; // cámbialo si necesitas

  // ===== Helpers DOM =====
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // ===== Dinero =====
  const MXN = n => (Number(n)||0).toLocaleString('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:0});

  // ===== Storage seguro =====
  function safeGet(key, fallback){ try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
  function safeSet(key, val){ try { localStorage.setItem(key, JSON.stringify(val)); } catch(e){} }

  const getCart = ()=> safeGet(CART_KEY, []);
  const setCart = (c)=> safeSet(CART_KEY, c);
  const getCartCount = ()=> getCart().reduce((s,p)=> s + Math.max(1, Number(p.cantidad)||1), 0);

  // ===== Toast =====
  function showToast(msg) {
    const t = $('#toastPB'); if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(()=> t.classList.remove('show'), 1600);
  }

  // ===== Badge carrito =====
  function updateCartBadge() {
    const b = $('#cartBadge'); if (!b) return;
    const n = getCartCount();
    if (n>0){ b.textContent = n; b.classList.remove('hidden'); }
    else { b.classList.add('hidden'); }
  }

  // ====== MODAL de producto + carrusel ======
  let _slides = []; let _idx = 0; let _currentProduct = null;
  let releaseTrap = null, lastFocus = null;

  function renderCarousel(imgs = []) {
    const track = $('#carouselTrack'); const dots = $('#carouselDots');
    if (!track || !dots) return;
    _slides = imgs.length ? imgs : ['productos/melasma.png'];
    _idx = 0;
    track.innerHTML = _slides.map(src =>
      `<div class="basis-full shrink-0 grid place-items-center">
         <img src="${src}" class="h-[420px] md:h-[520px] w-auto object-contain" alt="Foto del producto">
       </div>`).join('');
    dots.innerHTML = _slides.map((_,i)=>
      `<button type="button" class="w-2.5 h-2.5 rounded-full ${i===0?'bg-black':'bg-gray-300'}"
               aria-label="Ir a imagen ${i+1}" onclick="PB.goToSlide(${i})"></button>`).join('');
    goToSlide(0); bindCarouselControls();
  }

  function goToSlide(n){
    if(!_slides.length) return;
    _idx = (n + _slides.length) % _slides.length;
    const track = $('#carouselTrack'); if (track) track.style.transform = `translateX(-${_idx*100}%)`;
    const dots = $('#carouselDots'); if (!dots) return;
    [...dots.children].forEach((d,i)=>{
      d.classList.toggle('bg-black', i===_idx);
      d.classList.toggle('bg-gray-300', i!==_idx);
    });
  }

  function bindCarouselControls(){
    const prev = $('#prevBtn'), next = $('#nextBtn'), wrap = $('#carouselWrap');
    if (!wrap) return;
    if (prev) prev.onclick = ()=> goToSlide(_idx-1);
    if (next) next.onclick = ()=> goToSlide(_idx+1);
    // Swipe
    let sx=0, ex=0;
    wrap.addEventListener('touchstart', e=> sx = e.touches[0].clientX, {passive:true});
    wrap.addEventListener('touchend', e=>{
      ex = e.changedTouches[0].clientX;
      const dx = ex - sx; if (Math.abs(dx)>40) dx<0 ? goToSlide(_idx+1) : goToSlide(_idx-1);
    });
  }

  // Trap de foco y teclado en modal
  function trapFocus(container){
    const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    function onKey(e){
      const nodes = Array.from(container.querySelectorAll(FOCUSABLE));
      if (!nodes.length) return;
      const first = nodes[0], last = nodes[nodes.length-1];
      if (e.key === 'Tab'){
        if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
      }
      if (e.key === 'Escape') cerrarModal();
      if (e.key === 'ArrowLeft') goToSlide(_idx-1);
      if (e.key === 'ArrowRight') goToSlide(_idx+1);
    }
    container.addEventListener('keydown', onKey);
    return ()=> container.removeEventListener('keydown', onKey);
  }

  function abrirModal({images, nombre, precioTexto, precioNum, descripcion, detalles, id}){
    const modal = $('#modalProducto');
    if (!modal) return;
    const arrImgs = Array.isArray(images)? images : [images];
    renderCarousel(arrImgs);
    $('#modalNombre')?.replaceChildren(document.createTextNode(nombre||''));
    $('#modalPrecio')?.replaceChildren(document.createTextNode(precioTexto||''));
    $('#modalDescripcion')?.replaceChildren(document.createTextNode(descripcion||''));

    const cont = $('#modalDetalles'); if (cont){ cont.innerHTML=''; (detalles||[]).forEach(d=>{
      const div = document.createElement('div');
      div.className = 'flex justify-between border-b border-gray-200 py-1';
      div.innerHTML = `<span>${d.label}</span><span>${d.value}</span>`;
      cont.appendChild(div);
    });}

    _currentProduct = {
      id: id || (nombre||'').trim().toLowerCase().replace(/\s+/g,'-'),
      nombre: nombre||'',
      precio: Number(precioNum)||0,
      imagen: arrImgs[0]||'',
      descripcion: descripcion||'',
      cantidad: 1
    };

    // Mostrar modal
    modal.classList.remove('hidden'); modal.classList.add('flex');
    document.documentElement.classList.add('overflow-y-hidden');
    document.body.classList.add('overflow-y-hidden');

    lastFocus = document.activeElement;
    releaseTrap = trapFocus(modal);
    $('#modalBtnCarrito')?.focus();

    // Overlay close una sola vez
    modal.addEventListener('click', (e)=> { if (e.target.id === 'modalProducto') cerrarModal(); }, { once: true });

    // Acción comprar del modal
    const btn = $('#modalBtnCarrito');
    if (btn) btn.onclick = ()=> addToCart(_currentProduct);
  }

  function cerrarModal(){
    const m = $('#modalProducto'); if (!m) return;
    m.classList.add('hidden'); m.classList.remove('flex');
    document.documentElement.classList.remove('overflow-y-hidden');
    document.body.classList.remove('overflow-y-hidden');
    if (releaseTrap) releaseTrap();
    if (lastFocus) lastFocus.focus();
    _currentProduct = null;
  }

  // Lee data-* del botón (mantiene compatibilidad con onclick="openFromCard(this)")
  function openFromCard(el){
    const images = JSON.parse(el.dataset.images||'[]');
    const nombre = el.dataset.nombre||'';
    const precioTexto = el.dataset.precio||'';
    const precioNum = el.dataset.precionum || (parseInt(String(precioTexto).replace(/\D/g,''),10)||0);
    const descripcion = el.dataset.descripcion||'';
    const detalles = JSON.parse(el.dataset.detalles||'[]');
    const id = el.dataset.id || nombre.trim().toLowerCase().replace(/\s+/g,'-');
    abrirModal({ images, nombre, precioTexto, precioNum, descripcion, detalles, id });
  }

  // ====== Carrito lateral ======
  function addToCart(a,b,c,d,e){
    // Soporta addToCart(obj) o params sueltos
    let item = null;
    if (typeof a === 'object' && a !== null){
      item = { id:a.id, nombre:a.nombre, precio:Number(a.precio)||0, imagen:a.imagen||'', descripcion:a.descripcion||'', cantidad:1 };
    } else {
      item = { id:a, nombre:b, precio:Number(c)||0, imagen:d||'', descripcion:e||'', cantidad:1 };
    }
    const cart = getCart();
    const ex = cart.find(p=> p.id === item.id);
    if (ex) ex.cantidad = (ex.cantidad||1)+1; else cart.push(item);
    setCart(cart);

    updateCartBadge();
    showToast('Añadido: ' + item.nombre);

    const icon = $('#cartIcon');
    if (icon){ icon.classList.add('cart-bounce'); setTimeout(()=> icon.classList.remove('cart-bounce'), 300); }

    if (!$('#cartSidebar')?.classList.contains('hidden')) renderSidebar();

    // Analítica mínima
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event:'add_to_cart', value:item.precio, currency:'MXN', item_id:item.id });
  }

  function renderSidebar(){
    const cont = $('#cartSidebarItems'); if (!cont) return;
    const items = getCart(); let subtotal = 0;

    if (!items.length){
      cont.innerHTML = `<p class="text-gray-500 text-sm">Tu carrito está vacío.</p>`;
      $('#sidebarSubtotal')?.replaceChildren(document.createTextNode(MXN(0)));
      $('#sidebarTotal')?.replaceChildren(document.createTextNode(MXN(0)));
      return;
    }

    cont.innerHTML = items.map((p,i)=>{
      const qty  = Math.max(1, Number(p.cantidad)||1);
      const unit = Number(p.precio)||0;
      const line = unit*qty; subtotal += line;
      return `
      <div class="flex gap-4 items-center border-b pb-4">
        <img src="${p.imagen||''}" alt="${p.nombre||''}" class="w-20 h-20 object-cover rounded bg-gray-100">
        <div class="flex-1">
          <p class="font-medium">${p.nombre||''}</p>
          <p class="text-xs text-gray-500">${p.descripcion||''}</p>
          <p class="text-xs mt-1">Precio: ${MXN(unit)}</p>
          <div class="flex items-center mt-1">
            <button type="button" onclick="PB.cambiarCantidad(${i},-1)" class="px-2 border">-</button>
            <span class="px-3">${qty}</span>
            <button type="button" onclick="PB.cambiarCantidad(${i},1)" class="px-2 border">+</button>
          </div>
        </div>
        <div class="text-right">
          <p class="font-semibold">${MXN(line)}</p>
          <button type="button" onclick="PB.eliminarProducto(${i})" class="text-xs text-red-500">Eliminar</button>
        </div>
      </div>`;
    }).join('');

    $('#sidebarSubtotal')?.replaceChildren(document.createTextNode(MXN(subtotal)));
    $('#sidebarTotal')?.replaceChildren(document.createTextNode(MXN(subtotal)));
  }

  function cambiarCantidad(index, delta){
    const c = getCart(); if (!c[index]) return;
    c[index].cantidad = Math.max(1, (Number(c[index].cantidad)||1)+delta);
    setCart(c); renderSidebar(); updateCartBadge();
  }
  function eliminarProducto(index){
    const c = getCart(); c.splice(index,1); setCart(c);
    renderSidebar(); updateCartBadge();
  }
  function vaciarCarrito(){
    setCart([]); renderSidebar(); updateCartBadge(); showToast('Carrito vaciado');
  }

  function toggleCart(open = null){
    const overlay = $('#cartSidebar'); const panel = $('#cartPanel');
    if (!overlay || !panel) return;
    const isHidden = overlay.classList.contains('hidden');
    const willOpen = open===null ? isHidden : open;

    if (willOpen){
      renderSidebar(); overlay.classList.remove('hidden');
      requestAnimationFrame(()=> panel.classList.add('open'));
    } else {
      panel.classList.remove('open');
      setTimeout(()=> overlay.classList.add('hidden'), 250);
    }
  }

  function checkoutWhatsApp(){
    const items = getCart();
    if (!items.length){ toggleCart(false); return; }
    const total = items.reduce((s,p)=> s + (Number(p.precio)||0)*Math.max(1, Number(p.cantidad)||1), 0);
    const lineas = items.map(p=>{
      const qty = Math.max(1, Number(p.cantidad)||1);
      const unit = Number(p.precio)||0;
      return `• ${p.nombre} x${qty} — ${MXN(unit*qty)}`;
    }).join('%0A');
    const mensaje = `Hola, quiero confirmar mi pedido:%0A%0A${lineas}%0A%0ATotal: ${encodeURIComponent(MXN(total))}%0A%0ADatos de envío:%0ANombre:%0ADirección:%0ATeléfono:`;
    window.open(`https://wa.me/${WHATSAPP}?text=${mensaje}`, '_blank');
  }

  // ===== Init & Atajos =====
  function init(){
    updateCartBadge();

    const cartIcon = $('#cartIcon');
    if (cartIcon){
      cartIcon.addEventListener('click', (e)=>{ e.currentTarget.classList.add('cart-bounce'); setTimeout(()=> e.currentTarget.classList.remove('cart-bounce'), 300); toggleCart(true); });
      cartIcon.addEventListener('keydown', (e)=>{ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCart(true); }});
    }

    const cartOverlay = $('#cartSidebar');
    if (cartOverlay) cartOverlay.addEventListener('click', (e)=>{ if (e.target.id === 'cartSidebar') toggleCart(false); });

    // Cerrar con Escape (modal o carrito)
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const modal = $('#modalProducto'); const overlay = $('#cartSidebar');
      if (modal && !modal.classList.contains('hidden')) cerrarModal();
      else if (overlay && !overlay.classList.contains('hidden')) toggleCart(false);
    });
  }

  document.addEventListener('DOMContentLoaded', init);

  // ===== Exponer API mínima global (compatibilidad con tu HTML actual) =====
  window.PB = Object.assign(window.PB || {}, {
    // modal / carrusel
    abrirModal, cerrarModal, goToSlide,
    // carrito
    addToCart, renderSidebar, cambiarCantidad, eliminarProducto, vaciarCarrito, toggleCart, checkoutWhatsApp,
    // util
    updateCartBadge, MXN
  });

  // Mantener soporte para onclick="openFromCard(this)"
  window.openFromCard = openFromCard;

})();
