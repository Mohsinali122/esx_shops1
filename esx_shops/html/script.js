/* ===========================
   ESX Shops — script.js
   =========================== */

'use strict';

// ---- State ----
let currentZone     = null;
let resourceName    = 'esx_shops';
let playerBalance   = 0;
let cart            = {};   // { itemName: { label, price, qty } }
let shopItems       = [];

// ---- Item icon map ----
const ICONS = {
    bread:      'fa-bread-slice',
    water:      'fa-droplet',
    burger:     'fa-burger',
    cola:       'fa-glass-water',
    beer:       'fa-beer-mug-empty',
    wine:       'fa-wine-bottle',
    donut:      'fa-cookie-bite',
    coffee:     'fa-mug-hot',
    sandwich:   'fa-hotdog',
    juice:      'fa-glass-citrus',
    milk:       'fa-bottle-water',
    candy:      'fa-candy-cane',
    chips:      'fa-bowl-food',
    default:    'fa-box-open',
};

function getIcon(name = '') {
    const lower = name.toLowerCase();
    for (const key in ICONS) {
        if (lower.includes(key)) return ICONS[key];
    }
    return ICONS.default;
}

// ---- NUI message handler ----
window.addEventListener('message', (event) => {
    const data = event.data;

    switch (data.action) {
        case 'openShop':
            currentZone   = data.zone;
            playerBalance = data.balance || 0;
            shopItems     = data.items  || [];
            resourceName  = data.resource || resourceName;

            document.getElementById('shop-name').textContent     = data.shopLabel || 'متجر';
            document.getElementById('player-balance').textContent = fmtNum(playerBalance);

            resetCart();
            renderItems(shopItems);
            open();
            break;

        case 'closeShop':
            close();
            break;

        case 'notification':
            toast(data.msg, data.type || 'info');
            break;
    }
});

// ---- Open / Close ----
function open() {
    const el = document.getElementById('shop-wrapper');
    if (el) el.classList.add('visible');
    SetNuiFocus(true, true);
}

function close() {
    const el = document.getElementById('shop-wrapper');
    if (el) el.classList.remove('visible');
    closeModal();
    SetNuiFocus(false, false);
    fetch(`https://${resourceName}/closeShop`, { method: 'POST', body: JSON.stringify({}) });
}

// NUI safety shim for browser testing
function SetNuiFocus(a, b) {
    if (typeof window.invokeNative === 'undefined') return;
}

// ---- Render items ----
function renderItems(items) {
    const grid = document.getElementById('items-grid');
    if (!grid) return;
    grid.innerHTML = '';

    items.forEach(item => {
        const icon = getIcon(item.name);
        const card = document.createElement('div');
        card.className = 'item-card';
        card.dataset.name = item.name;
        card.innerHTML = `
            <div class="item-icon"><i class="fas ${icon}"></i></div>
            <div class="item-name">${item.label}</div>
            <div class="item-price"><i class="fas fa-dollar-sign"></i>${fmtNum(item.price)}</div>
            <div class="item-add-indicator" id="ind-${item.name}">0</div>
        `;
        card.addEventListener('click', () => addToCart(item));
        grid.appendChild(card);
    });
}

// ---- Cart logic ----
function addToCart(item) {
    if (cart[item.name]) {
        if (cart[item.name].qty >= 25) {
            toast('الحد الأقصى للكمية هو 25', 'error');
            return;
        }
        cart[item.name].qty++;
    } else {
        cart[item.name] = { label: item.label, price: item.price, qty: 1 };
    }
    updateCartUI();
    syncCardState(item.name);
}

function changeQty(name, delta) {
    if (!cart[name]) return;
    cart[name].qty += delta;
    if (cart[name].qty <= 0) {
        delete cart[name];
    }
    updateCartUI();
    syncCardState(name);
}

function syncCardState(name) {
    const card = document.querySelector(`.item-card[data-name="${name}"]`);
    const ind  = document.getElementById(`ind-${name}`);
    if (!card) return;
    const inCart = !!cart[name];
    card.classList.toggle('in-cart', inCart);
    if (ind) ind.textContent = inCart ? cart[name].qty : 0;
}

function resetCart() {
    cart = {};
    updateCartUI();
    document.querySelectorAll('.item-card').forEach(c => c.classList.remove('in-cart'));
}

// ---- تم إصلاح وبناء دالة تحديث السلة بالكامل هنا ----
function updateCartUI() {
    const list = document.getElementById('cart-list');
    const total = document.getElementById('cart-total');
    const buyBtn = document.getElementById('buy-btn');
    
    if (!list || !total || !buyBtn) return;

    const keys = Object.keys(cart);
    list.innerHTML = ''; // تفريغ القائمة بالكامل بأمان

    // حالة: السلة فارغة (يتم إنشاء العنصر جديداً في كل مرة)
    if (!keys.length) {
        list.innerHTML = `
            <div class="cart-empty" id="cart-empty">
                <i class="fas fa-shopping-cart"></i>
                <span>السلة فارغة</span>
            </div>
        `;
        total.textContent = '0 $';
        total.style.color = '';
        buyBtn.disabled = true;
        return;
    }

    // حالة: السلة تحتوي على عناصر
    let sum = 0;
    keys.forEach(name => {
        const row  = cart[name];
        const sub  = row.price * row.qty;
        sum += sub;

        const el = document.createElement('div');
        el.className = 'cart-row';
        el.innerHTML = `
            <span class="cart-row-name">${row.label}</span>
            <div class="qty-controls">
                <button class="qty-btn remove" onclick="changeQty('${name}', -1)">−</button>
                <span class="qty-num">${row.qty}</span>
                <button class="qty-btn" onclick="changeQty('${name}', 1)">+</button>
            </div>
            <span class="row-price">${fmtNum(sub)} $</span>
        `;
        list.appendChild(el);
    });

    total.textContent = fmtNum(sum) + ' $';
    buyBtn.disabled = (sum > playerBalance);

    if (sum > playerBalance) {
        total.style.color = 'var(--red)';
    } else {
        total.style.color = 'var(--green)';
    }
}

function getCartTotal() {
    return Object.values(cart).reduce((s, r) => s + r.price * r.qty, 0);
}

// ---- Buy flow ----
document.getElementById('buy-btn').addEventListener('click', () => {
    const keys  = Object.keys(cart);
    if (!keys.length) return;

    const total = getCartTotal();
    let itemsHtml = keys.map(n => `<strong>${cart[n].qty}x ${cart[n].label}</strong>`).join('، ');

    document.getElementById('modal-body').innerHTML = `
        ${itemsHtml}
        <span class="price-tag">${fmtNum(total)} $</span>
    `;

    openModal();
});

document.getElementById('modal-confirm').addEventListener('click', () => {
    const items = Object.entries(cart).map(([name, r]) => ({ name, qty: r.qty }));
    fetch(`https://${resourceName}/buyItems`, {
        method: 'POST',
        body: JSON.stringify({ zone: currentZone, items })
    });
    closeModal();
    close();
});

document.getElementById('modal-cancel').addEventListener('click', closeModal);

function openModal()  { 
    const el = document.getElementById('confirm-modal');
    if (el) el.classList.add('visible'); 
}
function closeModal() { 
    const el = document.getElementById('confirm-modal');
    if (el) el.classList.remove('visible'); 
}

// ---- Close btn ----
document.getElementById('close-btn').addEventListener('click', close);

// ---- ESC key ----
document.addEventListener('keyup', (e) => {
    if (e.key === 'Escape') close();
});

// ---- Toast ----
function toast(msg, type = 'info') {
    const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info' };
    const container = document.getElementById('toast-container');
    if (!container) return;

    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${msg}`;
    container.appendChild(el);
    
    setTimeout(() => {
        el.style.animation = 'toastOut 0.25s ease forwards';
        setTimeout(() => el.remove(), 250);
    }, 2800);
}

// ---- Helpers ----
function fmtNum(n) {
    return Number(n).toLocaleString('ar-SA');
}