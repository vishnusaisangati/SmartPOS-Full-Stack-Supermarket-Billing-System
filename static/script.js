// ==========================================================================
// SmartPOS - Frontend Application Logic
// ==========================================================================

// Global State
let cart = [];
let isScannerRunning = false;
let scannerCooldown = false;
const COOLDOWN_MS = 1500; // 1.5 seconds delay between scanner reads
let detectionBuffer = []; // Rolling buffer to filter barcode noise

// DOM Elements
const loginOverlay = document.getElementById('login-overlay');
const loginCard = document.getElementById('login-card');
const forgotPasswordCard = document.getElementById('forgot-password-card');
const loginForm = document.getElementById('login-form');
const loginUsername = document.getElementById('login-username');
const loginPassword = document.getElementById('login-password');
const forgotPasswordForm = document.getElementById('forgot-password-form');
const forgotUsername = document.getElementById('forgot-username');
const forgotPasswordLink = document.getElementById('forgot-password-link');
const backToLoginLink = document.getElementById('back-to-login-link');
const userBadge = document.getElementById('user-badge');
const usernameDisplay = document.getElementById('username-display');
const roleDisplay = document.getElementById('role-display');
const logoutBtn = document.getElementById('logout-btn');

const toggleScannerBtn = document.getElementById('toggle-scanner-btn');
const scannerPlaceholder = document.getElementById('scanner-placeholder');
const scannerLaser = document.getElementById('scanner-laser');
const scannerStatusIndicator = document.getElementById('scanner-status-indicator');
const scannerStatusText = document.getElementById('scanner-status-text');
const cooldownBadge = document.getElementById('cooldown-badge');

const manualLookupForm = document.getElementById('manual-lookup-form');
const manualBarcodeField = document.getElementById('manual-barcode');
const manualQtyField = document.getElementById('manual-qty');

const productSearchInput = document.getElementById('product-search-input');
const searchDropdown = document.getElementById('search-dropdown');

const cartItemsBody = document.getElementById('cart-items-body');
const emptyCartRow = document.getElementById('empty-cart-row');
const clearCartBtn = document.getElementById('clear-cart-btn');
const checkoutBtn = document.getElementById('checkout-btn');

const summarySubtotal = document.getElementById('summary-subtotal');
const summaryTax = document.getElementById('summary-tax');
const summaryTotal = document.getElementById('summary-total');

// Modal Elements
const receiptModal = document.getElementById('receipt-modal');
const receiptItemsBody = document.getElementById('receipt-items-body');
const receiptSubtotal = document.getElementById('receipt-subtotal');
const receiptTax = document.getElementById('receipt-tax');
const receiptTotal = document.getElementById('receipt-total');
const receiptDateTime = document.getElementById('receipt-date-time');
const receiptTxNumber = document.getElementById('receipt-tx-number');
const closeModalBtn = document.getElementById('close-modal-btn');
const printReceiptBtn = document.getElementById('print-receipt-btn');

// Toast Notification Container
const toastContainer = document.getElementById('toast-container');

// Discount Input and Line Item Elements
const discountHintRow = document.getElementById('discount-hint-row');
const summaryDiscountRow = document.getElementById('summary-discount-row');
const summaryDiscountLabel = document.getElementById('summary-discount-label');
const summaryDiscount = document.getElementById('summary-discount');

const receiptDiscountRow = document.getElementById('receipt-discount-row');
const receiptDiscountLabel = document.getElementById('receipt-discount-label');
const receiptDiscount = document.getElementById('receipt-discount');

// Tab Nav Elements
const viewTerminalBtn = document.getElementById('view-terminal-btn');
const viewReportsBtn = document.getElementById('view-reports-btn');
const viewProductsBtn = document.getElementById('view-products-btn');
const terminalView = document.getElementById('terminal-view');
const reportsView = document.getElementById('reports-view');
const productsView = document.getElementById('products-view');

// Manage Products DOM Elements
const productsTableBody = document.getElementById('products-table-body');
const productsPrevBtn = document.getElementById('products-prev-btn');
const productsNextBtn = document.getElementById('products-next-btn');
const productsPageInfo = document.getElementById('products-page-info');
const addProductBtn = document.getElementById('add-product-btn');
const productModal = document.getElementById('product-modal');
const closeProductModalBtn = document.getElementById('close-product-modal-btn');
const productForm = document.getElementById('product-form');
const productModalTitle = document.getElementById('product-modal-title');
const productBarcodeInput = document.getElementById('product-barcode-input');
const productNameInput = document.getElementById('product-name-input');
const productPriceInput = document.getElementById('product-price-input');
const productStockInput = document.getElementById('product-stock-input');

let productsCurrentPage = 1;
const productsLimit = 10;
let editingProductBarcode = null;

// Report KPI Elements
const reportTodayRevenue = document.getElementById('report-today-revenue');
const reportTodayTxCount = document.getElementById('report-today-tx-count');
const refreshReportsBtn = document.getElementById('refresh-reports-btn');

// Today's Tables & Lists
const reportsTxTbody = document.getElementById('reports-tx-tbody');
const reportTopProductsList = document.getElementById('report-top-products-list');

// Paginated History Elements
const historyTxTbody = document.getElementById('history-tx-tbody');
const prevPageBtn = document.getElementById('prev-page-btn');
const nextPageBtn = document.getElementById('next-page-btn');
const pageInfoText = document.getElementById('page-info-text');

let historyCurrentPage = 1;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    updateCartUI();
    checkAuthStatus();

    // Check if redirect contains password reset success query param
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('reset') === 'success') {
        showToast("Password reset successfully! Please log in with your new password.", "success");
        window.history.replaceState({}, document.title, window.location.pathname);
    }
});

// ==========================================================================
// Event Listeners
// ==========================================================================
function setupEventListeners() {
    // Login form submission
    loginForm.addEventListener('submit', handleLoginSubmit);
    // Logout button click
    logoutBtn.addEventListener('click', handleLogout);

    // Forgot Password Toggle Links
    forgotPasswordLink.addEventListener('click', (e) => {
        e.preventDefault();
        loginCard.style.display = 'none';
        forgotPasswordCard.style.display = 'block';
        forgotUsername.focus();
    });

    backToLoginLink.addEventListener('click', (e) => {
        e.preventDefault();
        forgotPasswordCard.style.display = 'none';
        loginCard.style.display = 'block';
        loginUsername.focus();
    });

    // Forgot Password Form Submit
    forgotPasswordForm.addEventListener('submit', handleForgotPasswordSubmit);

    // Scanner control
    toggleScannerBtn.addEventListener('click', toggleScanner);

    // Manual form lookup
    manualLookupForm.addEventListener('submit', handleManualSubmit);

    // Product Search input, focus, and outside click listeners
    productSearchInput.addEventListener('input', handleSearchInput);
    productSearchInput.addEventListener('focus', handleSearchFocus);
    document.addEventListener('click', handleOutsideClick);

    // Clear cart
    clearCartBtn.addEventListener('click', clearCart);

    // Checkout
    checkoutBtn.addEventListener('click', processCheckout);

    // Receipt Modal Close
    closeModalBtn.addEventListener('click', closeReceiptModal);

    // Print Receipt
    printReceiptBtn.addEventListener('click', () => window.print());

    // Tab Navigation Controls
    viewTerminalBtn.addEventListener('click', () => switchTab('terminal'));
    viewReportsBtn.addEventListener('click', () => switchTab('reports'));
    viewProductsBtn.addEventListener('click', () => switchTab('products'));

    // Reports Refresh & Pagination
    refreshReportsBtn.addEventListener('click', loadReports);
    prevPageBtn.addEventListener('click', () => loadTransactionHistory(historyCurrentPage - 1));
    nextPageBtn.addEventListener('click', () => loadTransactionHistory(historyCurrentPage + 1));

    // Product Management Event Listeners
    addProductBtn.addEventListener('click', openAddProduct);
    closeProductModalBtn.addEventListener('click', closeProductModal);
    productForm.addEventListener('submit', handleProductFormSubmit);
    productsPrevBtn.addEventListener('click', () => fetchProducts(productsCurrentPage - 1));
    productsNextBtn.addEventListener('click', () => fetchProducts(productsCurrentPage + 1));
}

// ==========================================================================
// Authentication Utilities & Handlers
// ==========================================================================
async function checkAuthStatus() {
    try {
        const response = await fetch('/auth/status');
        if (!response.ok) {
            showLoginOverlay();
            return;
        }
        const data = await response.json();
        if (data.logged_in) {
            loginOverlay.style.display = 'none';
            userBadge.style.display = 'inline-flex';
            usernameDisplay.textContent = data.username;
            roleDisplay.textContent = data.role.toUpperCase();
            logoutBtn.style.display = 'inline-flex';
            
            if (data.role === 'cashier') {
                viewReportsBtn.style.display = 'none';
                viewProductsBtn.style.display = 'none';
                switchTab('terminal');
            } else {
                viewReportsBtn.style.display = 'inline-flex';
                viewProductsBtn.style.display = 'inline-flex';
            }
        } else {
            showLoginOverlay();
        }
    } catch (err) {
        console.error("Auth check failed:", err);
        showLoginOverlay();
    }
}

function showLoginOverlay() {
    loginOverlay.style.display = 'flex';
    userBadge.style.display = 'none';
    logoutBtn.style.display = 'none';
    stopScanner();
}

async function handleLoginSubmit(e) {
    e.preventDefault();
    const username = loginUsername.value.trim();
    const password = loginPassword.value;

    if (!username || !password) return;

    try {
        const response = await fetch('/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            loginOverlay.style.display = 'none';
            loginUsername.value = '';
            loginPassword.value = '';
            
            userBadge.style.display = 'inline-flex';
            usernameDisplay.textContent = data.username;
            roleDisplay.textContent = data.role.toUpperCase();
            logoutBtn.style.display = 'inline-flex';
            
            if (data.role === 'cashier') {
                viewReportsBtn.style.display = 'none';
                viewProductsBtn.style.display = 'none';
                switchTab('terminal');
            } else {
                viewReportsBtn.style.display = 'inline-flex';
                viewProductsBtn.style.display = 'inline-flex';
            }
            
            showToast(`Welcome back, ${data.username}!`, "success");
        } else {
            showToast(data.error || "Invalid username or password", "error");
            loginPassword.value = '';
            loginPassword.focus();
        }
    } catch (err) {
        console.error("Login request failed:", err);
        showToast("Error connecting to server for login.", "error");
    }
}

async function handleLogout() {
    try {
        const response = await fetch('/logout', { method: 'POST' });
        if (response.ok) {
            clearCart();
            showLoginOverlay();
            showToast("Logged out successfully", "success");
        } else {
            showToast("Logout failed on server.", "error");
        }
    } catch (err) {
        console.error("Logout request failed:", err);
        showLoginOverlay();
    }
}

function handleUnauthorized() {
    stopScanner();
    cart = [];
    updateCartUI();
    showLoginOverlay();
    showToast("Session expired. Please log in again.", "warning");
}

async function handleForgotPasswordSubmit(e) {
    e.preventDefault();
    const username = forgotUsername.value.trim();
    if (!username) return;

    const submitBtn = forgotPasswordForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending Request...';

    try {
        const response = await fetch('/forgot-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showToast(data.message || "Reset link has been sent if the account exists.", "success");
            
            // Switch back to login card
            forgotUsername.value = '';
            forgotPasswordCard.style.display = 'none';
            loginCard.style.display = 'block';
            loginUsername.focus();
        } else {
            showToast(data.error || "Failed to process request.", "error");
        }
    } catch (err) {
        console.error("Forgot password request failed:", err);
        showToast("Error connecting to server for password reset.", "error");
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ==========================================================================
// Toast Notification Utility
// ==========================================================================
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let iconClass = 'fa-circle-info';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-triangle-exclamation';
    if (type === 'warning') iconClass = 'fa-circle-exclamation';

    toast.innerHTML = `
        <i class="fa-solid ${iconClass}"></i>
        <span>${message}</span>
    `;

    toastContainer.appendChild(toast);

    // Automatically remove after 3.5 seconds
    setTimeout(() => {
        toast.style.animation = 'fade-out 0.4s ease-out forwards';
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

// Play Synthetic scanner beep sound
function playBeep() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(1200, audioCtx.currentTime); // crisp barcode scan tone
        gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime); // comfortable volume

        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.08); // brief beep duration
    } catch (e) {
        console.warn("Web audio api beep could not play:", e);
    }
}

// Flash effect on scanning
function triggerCameraFlash() {
    const viewport = document.getElementById('interactive');
    
    // Create element if not exists
    let flash = viewport.querySelector('.scanner-flash');
    if (!flash) {
        flash = document.createElement('div');
        flash.className = 'scanner-flash';
        viewport.appendChild(flash);
    }
    
    flash.classList.add('flash-animate');
    setTimeout(() => {
        flash.classList.remove('flash-animate');
    }, 300);
}

// ==========================================================================
// QuaggaJS Barcode Scanner Controls
// ==========================================================================
function toggleScanner() {
    if (isScannerRunning) {
        stopScanner();
    } else {
        startScanner();
    }
}

function startScanner() {
    scannerPlaceholder.style.display = 'none';
    scannerLaser.style.display = 'block';
    
    // Show visual scanning indicator overlay
    const scanningIndicator = document.getElementById('scanner-scanning-indicator');
    if (scanningIndicator) {
        scanningIndicator.style.display = 'flex';
    }
    
    toggleScannerBtn.innerHTML = '<i class="fa-solid fa-square-stop"></i> Stop Camera';
    toggleScannerBtn.classList.replace('btn-secondary', 'btn-danger');

    // Update Status Indicator
    scannerStatusIndicator.classList.add('scanning');
    scannerStatusText.textContent = 'Scanner Active';

    detectionBuffer = []; // Reset buffer on startup

    Quagga.init({
        inputStream: {
            name: "Live",
            type: "LiveStream",
            target: document.querySelector('#interactive'),
            constraints: {
                width: { min: 640 },
                height: { min: 480 },
                facingMode: "environment" // Primary back-facing camera
            },
        },
        numOfWorkers: navigator.hardwareConcurrency || 4,
        frequency: 20,
        decoder: {
            readers: [
                "ean_reader",
                "code_128_reader"
            ],
            multiple: false
        },
        locator: {
            patchSize: "large",
            halfSample: false,
            area: {
                top: "15%",
                right: "5%",
                left: "5%",
                bottom: "15%"
            }
        }
    }, function(err) {
        if (err) {
            console.error("Quagga initialization failed: ", err);
            showToast("Failed to initialize webcam. Make sure permissions are granted.", "error");
            stopScanner();
            return;
        }
        
        Quagga.start();
        isScannerRunning = true;
        showToast("Webcam scanner started", "success");
    });

    // Log raw detection activity before majority voting
    Quagga.onProcessed(function(result) {
        if (result && result.codeResult && result.codeResult.code) {
            console.log("Barcode-like pattern processed in frame:", result.codeResult.code);
        }
    });

    // Handle barcode detection
    Quagga.onDetected(handleBarcodeDetected);
}

function stopScanner() {
    if (isScannerRunning) {
        try {
            Quagga.stop();
        } catch (e) {
            console.warn("Quagga stop error:", e);
        }
    }
    isScannerRunning = false;
    
    // Clear viewport and canvas overlay
    const interactive = document.getElementById('interactive');
    const drawingBuffer = interactive.querySelector('canvas.drawingBuffer');
    if (drawingBuffer) {
        drawingBuffer.remove();
    }
    const video = interactive.querySelector('video');
    if (video) {
        video.remove();
    }

    // Hide visual scanning indicator overlay
    const scanningIndicator = document.getElementById('scanner-scanning-indicator');
    if (scanningIndicator) {
        scanningIndicator.style.display = 'none';
    }

    // Reset UI Elements
    scannerPlaceholder.style.display = 'flex';
    scannerLaser.style.display = 'none';
    toggleScannerBtn.innerHTML = '<i class="fa-solid fa-play"></i> Start Camera';
    toggleScannerBtn.classList.replace('btn-danger', 'btn-secondary');

    // Reset status indicator
    scannerStatusIndicator.classList.remove('scanning');
    scannerStatusIndicator.classList.remove('cooldown');
    scannerStatusText.textContent = 'Scanner Off';
    cooldownBadge.style.display = 'none';

    detectionBuffer = []; // Reset buffer on shutdown
}

function handleBarcodeDetected(result) {
    if (!result || !result.codeResult || !result.codeResult.code) return;
    
    const barcode = result.codeResult.code.trim();
    
    // Basic structural filters to ignore partial scan noise
    if (barcode.length < 8) return;

    // Check scanner cooldown
    if (scannerCooldown) return;

    // Filter low-confidence reads: calculate average error
    if (result.codeResult.decodedCodes && Array.isArray(result.codeResult.decodedCodes)) {
        let errorSum = 0;
        let count = 0;
        for (const code of result.codeResult.decodedCodes) {
            if (code && typeof code.error === 'number') {
                errorSum += code.error;
                count++;
            }
        }
        if (count > 0) {
            const avgError = errorSum / count;
            if (avgError > 0.15) {
                console.log(`Discarded low-confidence read: "${barcode}" with average error ${avgError.toFixed(4)}`);
                return;
            }
        }
    }

    // Add detection to rolling buffer (2-out-of-3 majority vote)
    detectionBuffer.push(barcode);
    if (detectionBuffer.length > 3) {
        detectionBuffer.shift();
    }

    // Wait until buffer is full before voting
    if (detectionBuffer.length < 3) return;

    // Majority voting check: does the candidate appear at least 2 out of 3 times?
    const counts = {};
    let candidateCode = null;
    for (const code of detectionBuffer) {
        counts[code] = (counts[code] || 0) + 1;
        if (counts[code] >= 2) {
            candidateCode = code;
        }
    }

    if (!candidateCode) return;

    // Clear buffer after successful identification
    detectionBuffer = [];

    // Activate Cooldown
    scannerCooldown = true;
    scannerStatusIndicator.classList.replace('scanning', 'cooldown');
    scannerStatusText.textContent = 'Scanner Cooldown';
    cooldownBadge.style.display = 'inline-flex';

    // UI feedback
    playBeep();
    triggerCameraFlash();

    // Trigger Lookup API call
    lookupProductAndAdd(candidateCode);

    // Release cooldown after delay
    setTimeout(() => {
        scannerCooldown = false;
        if (isScannerRunning) {
            scannerStatusIndicator.classList.replace('cooldown', 'scanning');
            scannerStatusText.textContent = 'Scanner Active';
        } else {
            scannerStatusIndicator.classList.remove('cooldown');
            scannerStatusText.textContent = 'Scanner Off';
        }
        cooldownBadge.style.display = 'none';
    }, COOLDOWN_MS);
}

// ==========================================================================
// Product Lookup & API Integrations
// ==========================================================================
async function lookupProductAndAdd(barcode, quantity = 1) {
    try {
        const response = await fetch(`/lookup/${barcode}`);
        
        if (response.status === 401) {
            handleUnauthorized();
            return;
        }

        if (response.status === 404) {
            showToast(`Product not found: Barcode ${barcode}`, "warning");
            return;
        }

        if (!response.ok) {
            const data = await response.json();
            showToast(data.error || "Lookup request failed", "error");
            return;
        }

        const product = await response.json();
        
        // Add or increment item in local cart
        addToCart(product, quantity);

    } catch (err) {
        console.error("Lookup error:", err);
        showToast("Error connecting to terminal server.", "error");
    }
}

function handleManualSubmit(e) {
    e.preventDefault();
    const barcode = manualBarcodeField.value.trim();
    const qty = parseInt(manualQtyField.value, 10);

    if (!barcode) return;
    if (qty <= 0) {
        showToast("Quantity must be 1 or more", "warning");
        return;
    }

    lookupProductAndAdd(barcode, qty);
    
    // Reset manual form inputs
    manualBarcodeField.value = '';
    manualQtyField.value = '1';
    manualBarcodeField.focus();
}

// (handleApplyDiscount removed in favor of automatic tiered discounts)

// ==========================================================================
// Product Search Interactivity
// ==========================================================================
let searchDebounceTimeout = null;

function handleSearchInput() {
    if (searchDebounceTimeout) {
        clearTimeout(searchDebounceTimeout);
    }

    const query = productSearchInput.value.trim();
    if (!query) {
        hideSearchDropdown();
        return;
    }

    searchDebounceTimeout = setTimeout(() => {
        performProductSearch(query);
    }, 300);
}

function handleSearchFocus() {
    const query = productSearchInput.value.trim();
    if (query && searchDropdown.children.length > 0) {
        searchDropdown.style.display = 'block';
    }
}

function handleOutsideClick(e) {
    if (!productSearchInput.contains(e.target) && !searchDropdown.contains(e.target)) {
        hideSearchDropdown();
    }
}

function hideSearchDropdown() {
    searchDropdown.style.display = 'none';
    searchDropdown.innerHTML = '';
}

async function performProductSearch(query) {
    try {
        const response = await fetch(`/search?q=${encodeURIComponent(query)}`);
        if (response.status === 401) {
            handleUnauthorized();
            return;
        }
        if (!response.ok) {
            console.error("Search query execution failed");
            return;
        }

        const products = await response.json();
        renderSearchDropdown(products);
    } catch (err) {
        console.error("Error during product search query:", err);
    }
}

function renderSearchDropdown(products) {
    searchDropdown.innerHTML = '';

    if (products.length === 0) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'search-dropdown-empty';
        emptyDiv.textContent = 'No products found';
        searchDropdown.appendChild(emptyDiv);
        searchDropdown.style.display = 'block';
        return;
    }

    products.forEach(product => {
        const item = document.createElement('div');
        item.className = 'search-dropdown-item';
        
        const isLowStock = product.stock <= 5;
        const stockClass = isLowStock ? 'search-item-stock low-stock' : 'search-item-stock';
        const stockText = product.stock > 0 ? `Stock: ${product.stock}` : 'Out of Stock';

        item.innerHTML = `
            <div class="search-item-info">
                <span class="search-item-name">${product.name}</span>
                <span class="search-item-meta">₹${product.price.toFixed(2)} | Barcode: ${product.barcode}</span>
            </div>
            <span class="${stockClass}">${stockText}</span>
        `;

        item.addEventListener('click', () => {
            playBeep();
            addToCart(product, 1);
            productSearchInput.value = '';
            hideSearchDropdown();
        });

        searchDropdown.appendChild(item);
    });

    searchDropdown.style.display = 'block';
}

// ==========================================================================
// Cart State Operations
// ==========================================================================
function addToCart(product, quantity) {
    // Check if product is already in cart
    const existingIndex = cart.findIndex(item => item.barcode === product.barcode);
    
    if (existingIndex !== -1) {
        const newQty = cart[existingIndex].quantity + quantity;
        
        // Verify against stock limit
        if (newQty > product.stock) {
            showToast(`Cannot add. Stock limit reached. Available: ${product.stock}`, "warning");
            cart[existingIndex].quantity = product.stock; // Cap at max available
        } else {
            cart[existingIndex].quantity = newQty;
            showToast(`Updated quantity: ${product.name} (x${cart[existingIndex].quantity})`, "success");
        }
    } else {
        // Validate stock before adding new item
        if (quantity > product.stock) {
            showToast(`Insufficient stock. Available: ${product.stock}`, "warning");
            if (product.stock > 0) {
                cart.push({
                    barcode: product.barcode,
                    name: product.name,
                    price: product.price,
                    quantity: product.stock,
                    stock: product.stock
                });
                showToast(`Added maximum available: ${product.name} (x${product.stock})`, "success");
            }
        } else {
            cart.push({
                barcode: product.barcode,
                name: product.name,
                price: product.price,
                quantity: quantity,
                stock: product.stock
            });
            showToast(`Added to cart: ${product.name}`, "success");
        }
    }

    updateCartUI();
}

function updateItemQuantity(barcode, newQty) {
    const itemIndex = cart.findIndex(item => item.barcode === barcode);
    if (itemIndex === -1) return;

    if (newQty <= 0) {
        cart.splice(itemIndex, 1);
        showToast("Item removed from cart", "info");
    } else if (newQty > cart[itemIndex].stock) {
        showToast(`Only ${cart[itemIndex].stock} units available in stock.`, "warning");
        cart[itemIndex].quantity = cart[itemIndex].stock;
    } else {
        cart[itemIndex].quantity = newQty;
    }
    
    updateCartUI();
}

function removeItem(barcode) {
    cart = cart.filter(item => item.barcode !== barcode);
    showToast("Item removed from cart", "info");
    updateCartUI();
}

function clearCart() {
    if (cart.length === 0) return;
    cart = [];
    showToast("Cart cleared", "info");
    updateCartUI();
}

// ==========================================================================
// UI Rendering & Calculations
// ==========================================================================
function updateCartUI() {
    // Clear previous rows except header
    cartItemsBody.innerHTML = '';

    if (cart.length === 0) {
        cartItemsBody.appendChild(emptyCartRow);
        clearCartBtn.disabled = true;
        checkoutBtn.disabled = true;
        
        summarySubtotal.textContent = "₹0.00";
        summaryTax.textContent = "₹0.00";
        summaryTotal.textContent = "₹0.00";
        if (summaryDiscountRow) {
            summaryDiscountRow.style.display = 'none';
        }
        if (discountHintRow) {
            discountHintRow.style.display = 'none';
        }
        return;
    }

    clearCartBtn.disabled = false;
    checkoutBtn.disabled = false;

    let subtotal = 0;

    cart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="item-name-cell">${item.name}</td>
            <td class="text-hint">${item.barcode}</td>
            <td>₹${item.price.toFixed(2)}</td>
            <td>
                <div class="qty-control">
                    <button class="qty-btn" onclick="updateItemQuantity('${item.barcode}', ${item.quantity - 1})">
                        <i class="fa-solid fa-minus"></i>
                    </button>
                    <input type="number" class="qty-input" value="${item.quantity}" min="1" max="${item.stock}" 
                        onchange="updateItemQuantity('${item.barcode}', parseInt(this.value, 10) || 1)">
                    <button class="qty-btn" onclick="updateItemQuantity('${item.barcode}', ${item.quantity + 1})">
                        <i class="fa-solid fa-plus"></i>
                    </button>
                </div>
            </td>
            <td class="item-total-val">₹${itemTotal.toFixed(2)}</td>
            <td class="text-center">
                <button class="btn-icon-danger" onclick="removeItem('${item.barcode}')" title="Remove Item">
                    <i class="fa-regular fa-trash-can"></i>
                </button>
            </td>
        `;
        cartItemsBody.appendChild(row);
    });

    // Automatic Tiered Discount Calculations
    let discountPercent = 0;
    let nextTierText = "";
    
    if (subtotal >= 750) {
        discountPercent = 15;
        nextTierText = "Maximum discount tier reached (15% off)!";
    } else if (subtotal >= 500) {
        discountPercent = 10;
        nextTierText = `Add ₹${(750 - subtotal).toFixed(2)} more to get 15% off`;
    } else if (subtotal >= 350) {
        discountPercent = 8;
        nextTierText = `Add ₹${(500 - subtotal).toFixed(2)} more to get 10% off`;
    } else if (subtotal >= 200) {
        discountPercent = 5;
        nextTierText = `Add ₹${(350 - subtotal).toFixed(2)} more to get 8% off`;
    } else if (subtotal >= 100) {
        discountPercent = 2;
        nextTierText = `Add ₹${(200 - subtotal).toFixed(2)} more to get 5% off`;
    } else {
        discountPercent = 0;
        nextTierText = `Add ₹${(100 - subtotal).toFixed(2)} more to get 2% off`;
    }

    const discountAmount = subtotal * (discountPercent / 100);
    const discountedSubtotal = subtotal - discountAmount;
    const tax = discountedSubtotal * 0.05;
    const total = discountedSubtotal + tax;

    // Display summary data
    summarySubtotal.textContent = `₹${subtotal.toFixed(2)}`;
    
    if (discountPercent > 0) {
        summaryDiscountLabel.textContent = `Discount (${discountPercent}%)`;
        summaryDiscount.textContent = `-₹${discountAmount.toFixed(2)}`;
        summaryDiscountRow.style.display = 'flex';
    } else {
        summaryDiscountRow.style.display = 'none';
    }

    // Show next tier hint
    if (discountHintRow) {
        discountHintRow.textContent = nextTierText;
        discountHintRow.style.display = 'block';
    }

    summaryTax.textContent = `₹${tax.toFixed(2)}`;
    summaryTotal.textContent = `₹${total.toFixed(2)}`;
}

// ==========================================================================
// Checkout & Backend POST Transaction
// ==========================================================================
async function processCheckout() {
    if (cart.length === 0) return;

    // Show loading state
    checkoutBtn.disabled = true;
    checkoutBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing Checkout...';

    // Format payload for backend API
    const payload = cart.map(item => ({
        barcode: item.barcode,
        quantity: item.quantity
    }));

    try {
        const response = await fetch('/checkout', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (response.status === 401) {
            handleUnauthorized();
            return;
        }

        const result = await response.json();

        if (!response.ok) {
            showToast(result.error || "Checkout transaction failed", "error");
            updateCartUI(); // Reset visual state
            return;
        }

        // Trigger Beep feedback
        playBeep();
        setTimeout(playBeep, 150); // double beep for checkout success

        // Display Receipt Modal
        showReceiptModal(result);

        // Reset cart and update view
        cart = [];
        updateCartUI();

    } catch (err) {
        console.error("Checkout error:", err);
        showToast("Network error during checkout. Please try again.", "error");
    } finally {
        checkoutBtn.innerHTML = '<i class="fa-solid fa-cash-register"></i> Proceed to Checkout';
        checkoutBtn.disabled = cart.length === 0;
    }
}

// ==========================================================================
// Receipt Modal Operations
// ==========================================================================
function showReceiptModal(data) {
    // Clear old lines
    receiptItemsBody.innerHTML = '';

    // Date & Time formatting
    const now = new Date();
    const formattedDate = now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    receiptDateTime.textContent = formattedDate;

    // Use transactional ID returned by backend if available, else fall back to a random simulation
    const transactionId = data.txn_id || ('TXN-' + Math.floor(1000000000 + Math.random() * 9000000000));
    receiptTxNumber.textContent = transactionId;

    // Populate receipt items
    data.items.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="text-left">${item.name}</td>
            <td class="text-right">${item.quantity}</td>
            <td class="text-right">₹${item.price.toFixed(2)}</td>
            <td class="text-right">₹${item.total.toFixed(2)}</td>
        `;
        receiptItemsBody.appendChild(row);
    });

    // Populate receipt totals
    receiptSubtotal.textContent = `₹${data.subtotal.toFixed(2)}`;

    const discountAmount = data.discount_amount || 0;
    const discountPercent = data.discount_percent || 0;
    if (discountAmount > 0) {
        receiptDiscountLabel.textContent = `DISCOUNT (${discountPercent}%)`;
        receiptDiscount.textContent = `-₹${discountAmount.toFixed(2)}`;
        receiptDiscountRow.style.display = 'flex';
    } else {
        receiptDiscountRow.style.display = 'none';
    }

    receiptTax.textContent = `₹${data.tax.toFixed(2)}`;
    receiptTotal.textContent = `₹${data.total.toFixed(2)}`;

    // Show modal overlay
    receiptModal.style.display = 'flex';
}

function closeReceiptModal() {
    receiptModal.style.display = 'none';
    showToast("Ready for new checkout transaction", "info");
}

// ==========================================================================
// Reports Dashboard & Tab Controls
// ==========================================================================
function switchTab(tab) {
    if (tab === 'reports' && viewReportsBtn.style.display === 'none') {
        tab = 'terminal';
    }
    if (tab === 'products' && viewProductsBtn.style.display === 'none') {
        tab = 'terminal';
    }
    
    // Hide all views first
    terminalView.style.display = 'none';
    reportsView.style.display = 'none';
    if (productsView) productsView.style.display = 'none';
    
    // Remove active classes
    viewTerminalBtn.classList.remove('active-nav-btn');
    viewReportsBtn.classList.remove('active-nav-btn');
    if (viewProductsBtn) viewProductsBtn.classList.remove('active-nav-btn');
    
    if (tab === 'terminal') {
        terminalView.style.display = 'block';
        viewTerminalBtn.classList.add('active-nav-btn');
    } else if (tab === 'reports') {
        reportsView.style.display = 'block';
        viewReportsBtn.classList.add('active-nav-btn');
        loadReports();
    } else if (tab === 'products') {
        if (productsView) productsView.style.display = 'block';
        if (viewProductsBtn) viewProductsBtn.classList.add('active-nav-btn');
        fetchProducts(productsCurrentPage);
    }
}

function loadReports() {
    loadDailyReport();
    loadTransactionHistory(1);
}

async function loadDailyReport() {
    try {
        const response = await fetch('/reports/daily');
        if (response.status === 401) {
            handleUnauthorized();
            return;
        }
        if (response.status === 403) {
            showToast("Access denied: reports are owner-only.", "error");
            return;
        }
        if (!response.ok) {
            showToast("Failed to fetch daily sales report", "error");
            return;
        }

        const data = await response.json();
        if (data.status === 'success') {
            // Populate KPIs
            reportTodayRevenue.textContent = `₹${data.today_revenue.toFixed(2)}`;
            reportTodayTxCount.textContent = data.today_transactions_count;

            // Populate today's transactions table
            reportsTxTbody.innerHTML = '';
            if (data.transactions.length === 0) {
                reportsTxTbody.innerHTML = `
                    <tr>
                        <td colspan="4" class="text-center text-hint" style="padding: 30px;">
                            No transactions completed today yet.
                        </td>
                    </tr>
                `;
            } else {
                data.transactions.forEach(tx => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${tx.time}</td>
                        <td class="text-hint">${tx.txn_id}</td>
                        <td class="text-right">${tx.items_count}</td>
                        <td class="text-right" style="font-weight: 700; color: var(--success-color);">₹${tx.total.toFixed(2)}</td>
                    `;
                    reportsTxTbody.appendChild(row);
                });
            }

            // Populate top-selling products list
            reportTopProductsList.innerHTML = '';
            if (data.top_products.length === 0) {
                reportTopProductsList.innerHTML = `
                    <li class="text-center text-hint" style="justify-content: center; padding: 20px; border-style: dashed; width: 100%;">
                        No items sold today.
                    </li>
                `;
            } else {
                data.top_products.forEach(prod => {
                    const item = document.createElement('li');
                    item.innerHTML = `
                        <div class="top-product-info">
                            <span class="top-product-name">${prod.name}</span>
                            <span class="top-product-barcode">Barcode: ${prod.barcode}</span>
                        </div>
                        <span class="top-product-qty">x${prod.quantity}</span>
                    `;
                    reportTopProductsList.appendChild(item);
                });
            }
        }
    } catch (err) {
        console.error("Error loading daily report:", err);
        showToast("Error connecting to server to load reports.", "error");
    }
}

async function loadTransactionHistory(page) {
    if (page < 1) return;
    try {
        const response = await fetch(`/reports/transactions?page=${page}&limit=10`);
        if (response.status === 401) {
            handleUnauthorized();
            return;
        }
        if (response.status === 403) {
            showToast("Access denied: reports are owner-only.", "error");
            return;
        }
        if (!response.ok) {
            showToast("Failed to fetch transaction history", "error");
            return;
        }

        const data = await response.json();
        if (data.status === 'success') {
            historyCurrentPage = data.page;

            // Populate history table
            historyTxTbody.innerHTML = '';
            if (data.transactions.length === 0) {
                historyTxTbody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-center text-hint" style="padding: 30px;">
                            No transaction history available.
                        </td>
                    </tr>
                `;
            } else {
                data.transactions.forEach(tx => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${tx.created_at}</td>
                        <td class="text-hint">${tx.txn_id}</td>
                        <td class="text-right">${tx.items_count}</td>
                        <td class="text-right">₹${tx.subtotal.toFixed(2)}</td>
                        <td class="text-right">₹${tx.tax.toFixed(2)}</td>
                        <td class="text-right" style="font-weight: 700;">₹${tx.total.toFixed(2)}</td>
                    `;
                    historyTxTbody.appendChild(row);
                });
            }

            // Update pagination text & buttons
            pageInfoText.textContent = `Page ${data.page} of ${data.total_pages}`;
            prevPageBtn.disabled = data.page <= 1;
            nextPageBtn.disabled = data.page >= data.total_pages;
        }
    } catch (err) {
        console.error("Error loading transaction history:", err);
    }
}

// ==========================================================================
// Product Management Logic
// ==========================================================================
async function fetchProducts(page = 1) {
    try {
        const response = await fetch(`/products?page=${page}&limit=${productsLimit}`);
        
        if (response.status === 401) {
            handleUnauthorized();
            return;
        }
        if (response.status === 403) {
            showToast("Access Denied: Owner role required.", "error");
            switchTab('terminal');
            return;
        }

        const data = await response.json();
        if (response.ok) {
            productsCurrentPage = data.page;
            productsTableBody.innerHTML = '';

            if (!data.products || data.products.length === 0) {
                productsTableBody.innerHTML = `
                    <tr>
                        <td colspan="5" class="text-center text-hint" style="padding: 30px;">
                            No products found in the inventory.
                        </td>
                    </tr>
                `;
            } else {
                data.products.forEach(p => {
                    const row = document.createElement('tr');
                    row.style.borderBottom = '1px solid #e2e8f0';
                    row.innerHTML = `
                        <td style="padding: 12px; text-align: left; font-weight: 600;">${p.barcode}</td>
                        <td style="padding: 12px; text-align: left;">${escapeHtml(p.name)}</td>
                        <td style="padding: 12px; text-align: right;">₹${p.price.toFixed(2)}</td>
                        <td style="padding: 12px; text-align: right;">${p.stock}</td>
                        <td style="padding: 12px; text-align: center;">
                            <button class="btn btn-secondary btn-sm" onclick="openEditProduct('${p.barcode}', '${escapeHtml(p.name).replace(/'/g, "\\'")}', ${p.price}, ${p.stock})" style="margin-right: 5px;">
                                <i class="fa-solid fa-pen-to-square"></i> Edit
                            </button>
                            <button class="btn btn-danger btn-sm" onclick="deleteProduct('${p.barcode}')">
                                <i class="fa-solid fa-trash-can"></i> Delete
                            </button>
                        </td>
                    `;
                    productsTableBody.appendChild(row);
                });
            }

            // Update pagination
            productsPageInfo.textContent = `Page ${data.page} of ${data.total_pages}`;
            productsPrevBtn.disabled = data.page <= 1;
            productsNextBtn.disabled = data.page >= data.total_pages;
        } else {
            showToast(data.error || "Failed to load products.", "error");
        }
    } catch (err) {
        console.error("Error loading products:", err);
        showToast("Error connecting to server to load products.", "error");
    }
}

function openEditProduct(barcode, name, price, stock) {
    editingProductBarcode = barcode;
    productModalTitle.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit Product';
    
    productBarcodeInput.value = barcode;
    productBarcodeInput.disabled = true; // Barcode is read-only when editing
    
    productNameInput.value = name;
    productPriceInput.value = price;
    productStockInput.value = stock;
    
    productModal.style.display = 'flex';
}

function openAddProduct() {
    editingProductBarcode = null;
    productModalTitle.innerHTML = '<i class="fa-solid fa-box"></i> Add Product';
    
    productBarcodeInput.value = '';
    productBarcodeInput.disabled = false;
    
    productNameInput.value = '';
    productPriceInput.value = '';
    productStockInput.value = '';
    
    productModal.style.display = 'flex';
}

function closeProductModal() {
    productModal.style.display = 'none';
}

async function handleProductFormSubmit(e) {
    e.preventDefault();
    
    const barcode = productBarcodeInput.value.trim();
    const name = productNameInput.value.trim();
    const price = parseFloat(productPriceInput.value);
    const stock = parseInt(productStockInput.value, 10);
    
    if (!name || isNaN(price) || price <= 0 || isNaN(stock) || stock < 0) {
        showToast("Please enter valid product details.", "warning");
        return;
    }
    
    if (!editingProductBarcode && !barcode) {
        showToast("Barcode is required.", "warning");
        return;
    }
    
    const url = editingProductBarcode ? `/products/${editingProductBarcode}` : '/products';
    const method = editingProductBarcode ? 'PUT' : 'POST';
    const payload = editingProductBarcode ? { name, price, stock } : { barcode, name, price, stock };
    
    try {
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if (response.status === 401) {
            handleUnauthorized();
            return;
        }
        
        const data = await response.json();
        if (response.ok) {
            showToast(data.message || "Product saved successfully.", "success");
            closeProductModal();
            fetchProducts(productsCurrentPage);
        } else {
            showToast(data.error || "Failed to save product.", "error");
        }
    } catch (err) {
        console.error("Product form submit failed:", err);
        showToast("Error saving product details.", "error");
    }
}

async function deleteProduct(barcode) {
    const isTesting = new URLSearchParams(window.location.search).get('testing') === 'true';
    if (!isTesting && !confirm(`Are you sure you want to delete product '${barcode}'?`)) {
        return;
    }
    
    try {
        const response = await fetch(`/products/${barcode}`, { method: 'DELETE' });
        
        if (response.status === 401) {
            handleUnauthorized();
            return;
        }
        
        const data = await response.json();
        if (response.ok) {
            showToast(data.message || "Product deleted successfully.", "success");
            fetchProducts(productsCurrentPage);
        } else {
            // Show backend error clearly (especially reference error)
            showToast(data.error || "Failed to delete product.", "error");
        }
    } catch (err) {
        console.error("Product deletion failed:", err);
        showToast("Error deleting product.", "error");
    }
}

// Utility function to escape HTML string
function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

