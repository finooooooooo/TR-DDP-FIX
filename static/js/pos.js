let products = [];
let categories = [];
let cart = {}; // Object: productId -> { product, quantity }
let activeCategory = 'all';

document.addEventListener('DOMContentLoaded', () => {
    fetchProducts();
});

// Helper for currency formatting
function formatRupiah(number) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(number);
}

async function fetchProducts() {
    try {
        const response = await fetch('/api/products');
        const data = await response.json();
        products = data.products;
        categories = data.categories;

        renderCategories();
        renderProducts(activeCategory);
    } catch (error) {
        console.error('Error fetching products:', error);
        showToast('Failed to fetch products', 'error');
    }
}

function renderCategories() {
    const container = document.getElementById('category-filter');
    // Pill Tabs
    let html = `
        <button onclick="switchCategory('all')" class="px-6 py-2 rounded-full font-bold transition whitespace-nowrap ${activeCategory === 'all' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-500 hover:bg-gray-100'}">
            All Items
        </button>
    `;

    categories.forEach(cat => {
        const isActive = activeCategory === cat.id;
        html += `
            <button onclick="switchCategory(${cat.id})" class="px-6 py-2 rounded-full font-bold transition whitespace-nowrap ${isActive ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-500 hover:bg-gray-100'}">
                ${cat.name}
            </button>
        `;
    });

    container.innerHTML = html;
}

function switchCategory(id) {
    activeCategory = id;
    renderCategories(); // Update active state
    renderProducts(id);
}

function renderProducts(categoryId) {
    const container = document.getElementById('product-grid');
    container.innerHTML = '';

    const filtered = categoryId === 'all'
        ? products
        : products.filter(p => p.category_id === categoryId);

    filtered.forEach(p => {
        const isOutOfStock = p.is_inventory_managed && p.stock_quantity <= 0;
        const qtyInCart = cart[p.id] ? cart[p.id].quantity : 0;

        // Card HTML
        const card = document.createElement('div');
        // Container: White, rounded-2xl, soft shadow
        card.className = `bg-white rounded-2xl shadow-sm p-3 flex flex-col relative group transition hover:shadow-md ${isOutOfStock ? 'opacity-60 grayscale cursor-not-allowed' : ''}`;
        card.dataset.id = p.id; // Identifier for updates

        // Badge (Hidden if qty 0)
        const badgeStyle = qtyInCart > 0 ? '' : 'hidden';

        card.innerHTML = `
            <!-- Badge -->
            <div id="badge-${p.id}" class="absolute top-2 right-2 bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded-full shadow-md z-10 ${badgeStyle}">
                ${qtyInCart}
            </div>

            <!-- Image Area (Top half, rounded top corners) -->
            <div class="h-32 bg-gray-100 rounded-t-xl rounded-b-lg mb-3 overflow-hidden flex items-center justify-center relative">
                ${p.image_url ? `<img src="${p.image_url}" class="w-full h-full object-cover">` : '<svg class="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>'}

                <!-- Overlay for Out of Stock -->
                ${isOutOfStock ? '<div class="absolute inset-0 bg-gray-900 bg-opacity-10 flex items-center justify-center"><span class="bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">Sold Out</span></div>' : ''}
            </div>

            <!-- Content -->
            <div class="flex-1 flex flex-col justify-between">
                <div>
                    <h3 class="font-bold text-gray-800 text-sm leading-tight mb-1 line-clamp-2">${p.name}</h3>
                    <p class="text-blue-600 font-bold text-sm">${formatRupiah(p.price)}</p>
                </div>

                <!-- Add Button (Blue square bottom right) -->
                ${!isOutOfStock ? `
                <div class="mt-3 flex justify-end">
                    <button onclick="addToCart(${p.id})" class="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center hover:bg-blue-600 hover:text-white transition-colors duration-200">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
                    </button>
                </div>
                ` : ''}
            </div>
        `;

        container.appendChild(card);
    });
}

function updateProductBadges() {
    products.forEach(p => {
        const badge = document.getElementById(`badge-${p.id}`);
        if (badge) {
            const qty = cart[p.id] ? cart[p.id].quantity : 0;
            badge.innerText = qty;
            if (qty > 0) {
                badge.classList.remove('hidden');
            } else {
                badge.classList.add('hidden');
            }
        }
    });
}

function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (product.is_inventory_managed) {
        const currentQty = cart[productId] ? cart[productId].quantity : 0;
        if (currentQty >= product.stock_quantity) {
            showToast('Insufficient stock!', 'error');
            return;
        }
    }
    if (cart[productId]) {
        cart[productId].quantity++;
    } else {
        cart[productId] = {
            product: product,
            quantity: 1
        };
    }
    renderCart();
}

function updateQuantity(productId, change) {
    if (cart[productId]) {
        const newQty = cart[productId].quantity + change;
        if (newQty <= 0) {
            delete cart[productId];
        } else {
            if (change > 0 && cart[productId].product.is_inventory_managed) {
                if (newQty > cart[productId].product.stock_quantity) {
                    showToast('Insufficient stock!', 'error');
                    return;
                }
            }
            cart[productId].quantity = newQty;
        }
        renderCart();
    }
}

let cartSubtotal = 0;
let cartTax = 0;
let cartTotal = 0;

function renderCart() {
    const container = document.getElementById('cart-items');
    const subtotalEl = document.getElementById('cart-subtotal');
    const taxEl = document.getElementById('cart-tax');
    const totalEl = document.getElementById('cart-total');
    const btnTotalEl = document.getElementById('btn-total-display');
    const checkoutBtn = document.getElementById('checkout-btn');

    container.innerHTML = '';
    cartSubtotal = 0;

    const itemIds = Object.keys(cart);
    updateProductBadges();

    if (itemIds.length === 0) {
        container.innerHTML = `
            <div class="flex flex-col items-center justify-center h-64 text-gray-400">
                <svg class="w-16 h-16 mb-4 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
                <p>No items added yet</p>
            </div>`;
        checkoutBtn.disabled = true;
        subtotalEl.innerText = formatRupiah(0);
        taxEl.innerText = formatRupiah(0);
        totalEl.innerText = formatRupiah(0);
        btnTotalEl.innerText = formatRupiah(0);
        return;
    }

    checkoutBtn.disabled = false;

    itemIds.forEach(id => {
        const item = cart[id];
        const lineTotal = item.product.price * item.quantity;
        cartSubtotal += lineTotal;

        const div = document.createElement('div');
        div.className = 'flex items-center justify-between bg-gray-50 p-3 rounded-xl';
        div.innerHTML = `
            <div class="flex-1 mr-4">
                <h4 class="font-bold text-gray-800 text-sm">${item.product.name}</h4>
                <p class="text-xs text-blue-600 font-bold mt-1">${formatRupiah(item.product.price)}</p>
            </div>

            <div class="flex items-center bg-white rounded-lg shadow-sm border border-gray-100">
                <button onclick="updateQuantity(${id}, -1)" class="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-l-lg transition">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4"></path></svg>
                </button>
                <span class="w-8 text-center text-sm font-bold text-gray-800">${item.quantity}</span>
                <button onclick="updateQuantity(${id}, 1)" class="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-green-500 hover:bg-green-50 rounded-r-lg transition">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                </button>
            </div>
        `;
        container.appendChild(div);
    });

    // Updated Logic: Use Math.ceil to ensure integers and cover float drift
    cartTax = Math.ceil(cartSubtotal * 0.10);
    cartTotal = Math.ceil(cartSubtotal + cartTax);

    subtotalEl.innerText = formatRupiah(cartSubtotal);
    taxEl.innerText = formatRupiah(cartTax);
    totalEl.innerText = formatRupiah(cartTotal);
    btnTotalEl.innerText = formatRupiah(cartTotal);
}

// Checkout Logic
let currentPaymentMethod = 'cash';

function openCheckoutModal() {
    const modal = document.getElementById('checkout-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    document.getElementById('modal-total-display').innerText = formatRupiah(cartTotal);

    // Default to Cash
    selectPayment('cash');
}

function closeCheckoutModal() {
    const modal = document.getElementById('checkout-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    // Clear Success State if present
    document.getElementById('success-state')?.remove();
    // Reset regular content visibility
    document.querySelector('#checkout-modal > div > .bg-blue-900').style.display = 'block';
    document.querySelector('#checkout-modal > div > .p-6').style.display = 'block';
}

function selectPayment(method) {
    currentPaymentMethod = method;
    document.getElementById('payment-method').value = method;

    // UI Toggles for Buttons
    document.querySelectorAll('.payment-opt').forEach(btn => {
        btn.classList.remove('border-blue-600', 'bg-blue-50', 'text-blue-700', 'font-bold');
        btn.classList.add('border-gray-200', 'text-gray-600', 'font-medium');
    });
    const activeBtn = document.getElementById(`btn-${method}`);
    activeBtn.classList.remove('border-gray-200', 'text-gray-600', 'font-medium');
    activeBtn.classList.add('border-blue-600', 'bg-blue-50', 'text-blue-700', 'font-bold');

    // Section Visibility Logic
    const cashSection = document.getElementById('cash-section');
    const qrisSection = document.getElementById('qris-section');
    const confirmBtn = document.getElementById('confirm-pay-btn');
    const amountInput = document.getElementById('amount-received');

    if (method === 'qris') {
        cashSection.classList.add('hidden');
        qrisSection.classList.remove('hidden');
        // Enable Confirm immediately for QRIS (Implicit payment verification step in real life, but here assume done)
        confirmBtn.disabled = false;
        // Clear manual input to avoid confusion, though logic handles it
        amountInput.value = '';
    } else {
        qrisSection.classList.add('hidden');
        cashSection.classList.remove('hidden');
        // Reset Cash Validation
        amountInput.value = '';
        document.getElementById('change-display').innerText = formatRupiah(0);
        document.getElementById('validation-msg').classList.add('hidden');
        confirmBtn.disabled = true;
        amountInput.focus();
    }
}

function calculateChange() {
    if (currentPaymentMethod !== 'cash') return;

    const val = document.getElementById('amount-received').value;
    const received = val ? parseFloat(val) : 0;
    const change = received - cartTotal;
    const btn = document.getElementById('confirm-pay-btn');
    const msg = document.getElementById('validation-msg');

    if (change >= 0) {
        document.getElementById('change-display').innerText = formatRupiah(change);
        btn.disabled = false;
        msg.classList.add('hidden');
    } else {
        document.getElementById('change-display').innerText = formatRupiah(0);
        btn.disabled = true;
        msg.classList.remove('hidden');
    }
}

async function submitOrder() {
    let amountReceived;

    if (currentPaymentMethod === 'qris') {
        amountReceived = cartTotal; // Exact payment
    } else {
        amountReceived = parseFloat(document.getElementById('amount-received').value);
    }

    const payload = {
        cart: Object.keys(cart).map(id => ({
            product_id: parseInt(id),
            quantity: cart[id].quantity
        })),
        payment_method: currentPaymentMethod,
        amount_received: amountReceived
    };

    try {
        const response = await fetch('/api/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (response.ok) {
            // Show Success State inside Modal
            showSuccessModal(result);

            cart = {};
            renderCart();
            fetchProducts();
        } else {
            showToast(`Error: ${result.error}`, 'error');
        }
    } catch (error) {
        console.error('Order error:', error);
        showToast('Failed to submit order.', 'error');
    }
}

function showSuccessModal(result) {
    const modalInner = document.querySelector('#checkout-modal > div');

    // Hide standard content
    const header = modalInner.querySelector('.bg-blue-900');
    const body = modalInner.querySelector('.p-6');
    header.style.display = 'none';
    body.style.display = 'none';

    // Insert Success Content
    const successDiv = document.createElement('div');
    successDiv.id = 'success-state';
    successDiv.className = 'p-8 text-center';
    successDiv.innerHTML = `
        <div class="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-6">
            <svg class="h-10 w-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
        </div>
        <h3 class="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h3>
        <p class="text-gray-500 mb-6">Transaction ID: ${result.transaction_code}</p>

        <div class="space-y-3">
            <a href="/pos/receipt/${result.order_id}" target="_blank" class="block w-full bg-gray-800 hover:bg-gray-900 text-white font-bold py-3 px-4 rounded-xl transition">
                Print Receipt
            </a>
            <button onclick="closeCheckoutModal()" class="block w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-xl transition">
                New Order
            </button>
        </div>
    `;

    modalInner.appendChild(successDiv);
}
