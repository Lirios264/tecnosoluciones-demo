const checkoutForm = document.getElementById("checkoutForm");
const summaryProducts = document.getElementById("summaryProducts");
const emptyCartMessage = document.getElementById("emptyCartMessage");
const subtotalElement = document.getElementById("subtotal");
const totalElement = document.getElementById("total");
const confirmButton = document.getElementById("confirmar");
const catalogBase = new URL("../catalogo/", document.baseURI);
const shippingCost = 0;
const ordersStorageKey = "demoOrders";
const attemptsStorageKey = "demoCheckoutAttempts";
const attemptQueryKey = "attemptId";

if (!checkoutForm || !summaryProducts || !emptyCartMessage || !subtotalElement || !totalElement || !confirmButton) {
    throw new Error("Faltan elementos necesarios para Facturación.");
}

function readCart() {
    const storedCart = localStorage.getItem("cart");
    if (storedCart === null) return [];

    const parsedCart = JSON.parse(storedCart);
    if (!Array.isArray(parsedCart)) {
        throw new TypeError('Los datos guardados en "cart" deben ser una lista.');
    }

    return parsedCart;
}

function getQuantity(item) {
    const quantity = Number(item.quantity);
    return Number.isInteger(quantity) && quantity >= 0 ? quantity : 1;
}

function getPrice(item) {
    const price = Number(item.price);
    return Number.isFinite(price) ? price : 0;
}

function formatCOP(value) {
    return value.toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    });
}

function createProductRow(item) {
    if (!item || typeof item !== "object") {
        throw new TypeError("Cada producto de cart debe ser un objeto.");
    }

    const quantity = getQuantity(item);
    const price = getPrice(item);
    const name = typeof item.name === "string" && item.name ? item.name : "Producto";
    const row = document.createElement("div");
    row.className = "product";

    if (item.image) {
        const image = document.createElement("img");
        image.src = new URL(String(item.image), catalogBase).href;
        image.alt = name;
        row.appendChild(image);
    }

    const productInfo = document.createElement("div");
    productInfo.className = "product-info";

    const title = document.createElement("h4");
    title.textContent = name;

    const details = document.createElement("p");
    details.textContent = `Cantidad: ${quantity} · Precio unitario: ${formatCOP(price)}`;

    productInfo.append(title, details);

    const lineSubtotal = document.createElement("span");
    lineSubtotal.textContent = formatCOP(price * quantity);

    row.append(productInfo, lineSubtotal);
    return row;
}

function renderSummary(cart) {
    summaryProducts.textContent = "";
    emptyCartMessage.hidden = cart.length > 0;
    confirmButton.disabled = cart.length === 0;

    cart.forEach((item) => {
        summaryProducts.appendChild(createProductRow(item));
    });

    const subtotal = cart.reduce(
        (sum, item) => sum + getPrice(item) * getQuantity(item),
        0,
    );

    subtotalElement.textContent = formatCOP(subtotal);
    totalElement.textContent = `${formatCOP(subtotal + shippingCost)} COP`;
}

function syncCartFromStorage() {
    const cart = readCart();
    checkoutAttempt = ensureCheckoutAttempt(cart);
    renderSummary(cart);
}

function createRandomToken() {
    const randomBytes = new Uint8Array(12);
    crypto.getRandomValues(randomBytes);
    return Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function createOrderId() {
    return `TS-${Date.now().toString(36).toUpperCase()}-${createRandomToken()}`;
}

function getCartSignature(cart) {
    const products = cart
        .map((item) => ({
            id: String(item.id ?? ""),
            name: typeof item.name === "string" ? item.name : "",
            quantity: getQuantity(item),
            price: getPrice(item),
        }))
        .filter((item) => item.quantity > 0)
        .sort((first, second) => JSON.stringify(first).localeCompare(JSON.stringify(second)));

    return JSON.stringify(products);
}

function createCheckoutAttempt(cartSignature) {
    return {
        version: 1,
        id: createRandomToken(),
        orderId: createOrderId(),
        cartSignature,
    };
}

function readCheckoutAttempts() {
    const storedAttempts = localStorage.getItem(attemptsStorageKey);
    if (storedAttempts === null) return {};

    let attempts;
    try {
        attempts = JSON.parse(storedAttempts);
    } catch (error) {
        if (error instanceof SyntaxError) {
            console.error("Los intentos de compra guardados no tienen un formato JSON válido.", error);
        }
        throw error;
    }

    if (!attempts || typeof attempts !== "object" || Array.isArray(attempts)) {
        throw new TypeError('Los datos guardados en "demoCheckoutAttempts" deben ser un objeto.');
    }

    return attempts;
}

function readOrders() {
    const storedOrders = localStorage.getItem(ordersStorageKey);
    if (storedOrders === null) return {};

    let orders;
    try {
        orders = JSON.parse(storedOrders);
    } catch (error) {
        if (error instanceof SyntaxError) {
            console.error("El registro de pedidos no tiene un formato JSON válido.", error);
        }
        throw error;
    }

    if (!orders || typeof orders !== "object" || Array.isArray(orders)) {
        throw new TypeError('Los datos guardados en "demoOrders" deben ser un objeto.');
    }

    return orders;
}

function findOrderForAttempt(attemptId, cartSignature) {
    return Object.values(readOrders()).find(
        (order) => order?.attemptId === attemptId && order.cartSignature === cartSignature,
    );
}

function persistAttemptInUrl(attemptId) {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.get(attemptQueryKey) === attemptId) return;

    currentUrl.searchParams.set(attemptQueryKey, attemptId);
    window.history.replaceState(window.history.state, "", currentUrl.href);
}

let checkoutAttempt = null;

function ensureCheckoutAttempt(cart) {
    const cartSignature = getCartSignature(cart);
    const requestedAttemptId = new URL(window.location.href).searchParams.get(attemptQueryKey);
    const attempts = readCheckoutAttempts();
    const storedAttempt = requestedAttemptId ? attempts[requestedAttemptId] : null;
    let attempt = null;

    if (
        requestedAttemptId
        && storedAttempt?.id === requestedAttemptId
        && storedAttempt.cartSignature === cartSignature
    ) {
        attempt = storedAttempt;
    } else if (requestedAttemptId) {
        const existingOrder = findOrderForAttempt(requestedAttemptId, cartSignature);
        if (existingOrder) {
            attempt = {
                version: 1,
                id: requestedAttemptId,
                orderId: existingOrder.id,
                cartSignature,
            };
        }
    }

    if (!attempt) {
        attempt = createCheckoutAttempt(cartSignature);
    }

    attempts[attempt.id] = attempt;
    localStorage.setItem(attemptsStorageKey, JSON.stringify(attempts));
    persistAttemptInUrl(attempt.id);
    return attempt;
}

function createOrder(cart, attempt) {
    const products = cart
        .map((item) => {
            const quantity = getQuantity(item);
            const price = getPrice(item);
            const name = typeof item.name === "string" && item.name ? item.name : "Producto";

            return {
                id: item.id ?? null,
                name,
                image: typeof item.image === "string" ? item.image : "",
                quantity,
                price,
                subtotal: price * quantity,
            };
        })
        .filter((item) => item.quantity > 0);

    const subtotal = products.reduce((sum, item) => sum + item.subtotal, 0);
    const formData = new FormData(checkoutForm);

    return {
        version: 1,
        mode: "demo",
        id: attempt.orderId,
        attemptId: attempt.id,
        cartSignature: attempt.cartSignature,
        createdAt: new Date().toISOString(),
        customer: {
            name: String(formData.get("nombre") || "").trim(),
            phone: String(formData.get("telefono") || "").trim(),
            email: String(formData.get("correo") || "").trim(),
            address: String(formData.get("direccion") || "").trim(),
            city: String(formData.get("ciudad") || "").trim(),
            department: String(formData.get("departamento") || "").trim(),
        },
        products,
        subtotal,
        shipping: shippingCost,
        total: subtotal + shippingCost,
    };
}

let submissionStarted = false;

checkoutForm.addEventListener("submit", (event) => {
    event.preventDefault();

    if (submissionStarted || !checkoutForm.reportValidity()) return;

    const cart = readCart();
    checkoutAttempt = ensureCheckoutAttempt(cart);
    renderSummary(cart);

    if (cart.every((item) => getQuantity(item) <= 0)) {
        renderSummary([]);
        return;
    }

    try {
        const orders = readOrders();
        const existingOrder = orders[checkoutAttempt.orderId];

        if (existingOrder?.attemptId === checkoutAttempt.id) {
            submissionStarted = true;
            confirmButton.disabled = true;
            window.location.href = `confirmacion.html?orderId=${encodeURIComponent(existingOrder.id)}`;
            return;
        }

        const order = createOrder(cart, checkoutAttempt);
        if (order.products.length === 0) {
            renderSummary([]);
            return;
        }

        orders[order.id] = order;
        localStorage.setItem(ordersStorageKey, JSON.stringify(orders));
        submissionStarted = true;
        confirmButton.disabled = true;
        window.location.href = `confirmacion.html?orderId=${encodeURIComponent(order.id)}`;
    } catch (error) {
        submissionStarted = false;
        confirmButton.disabled = false;
        console.error("No se pudo guardar o recuperar el pedido demostrativo.", error);
        window.alert("No se pudo guardar o recuperar el pedido. Inténtalo nuevamente.");
    }
});

window.addEventListener("pageshow", syncCartFromStorage);
window.addEventListener("storage", (event) => {
    if (event.key === "cart" || event.key === null) {
        syncCartFromStorage();
    }
});

syncCartFromStorage();
