const confirmationIcon = document.getElementById("confirmationIcon");
const confirmationTitle = document.getElementById("confirmationTitle");
const confirmationMessage = document.getElementById("confirmationMessage");
const orderDetails = document.getElementById("orderDetails");
const orderId = document.getElementById("orderId");
const orderProducts = document.getElementById("orderProducts");
const orderTotal = document.getElementById("orderTotal");

if (!confirmationIcon || !confirmationTitle || !confirmationMessage || !orderDetails || !orderId || !orderProducts || !orderTotal) {
    throw new Error("Faltan elementos necesarios para mostrar la Confirmación.");
}

function formatCOP(value) {
    return value.toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    });
}

function isValidOrder(order) {
    if (!order || typeof order !== "object" || order.mode !== "demo" || typeof order.id !== "string" || !order.id.trim()) {
        return false;
    }

    if (!order.customer || typeof order.customer !== "object") return false;

    const requiredCustomerFields = ["name", "phone", "email", "address"];
    if (requiredCustomerFields.some((field) => typeof order.customer[field] !== "string" || !order.customer[field].trim())) {
        return false;
    }

    if (!Array.isArray(order.products) || order.products.length === 0) return false;

    const calculatedSubtotal = order.products.reduce((sum, product) => {
        if (
            !product
            || typeof product.name !== "string"
            || !product.name.trim()
            || !Number.isInteger(product.quantity)
            || product.quantity <= 0
            || !Number.isFinite(product.price)
            || product.price < 0
            || product.subtotal !== product.price * product.quantity
        ) {
            return NaN;
        }

        return sum + product.subtotal;
    }, 0);

    return (
        Number.isFinite(calculatedSubtotal)
        && Number.isFinite(order.subtotal)
        && order.subtotal === calculatedSubtotal
        && order.shipping === 0
        && Number.isFinite(order.total)
        && order.total === order.subtotal + order.shipping
    );
}

function readOrder(requestedOrderId) {
    if (!requestedOrderId) return null;

    const storedOrders = localStorage.getItem("demoOrders");
    if (storedOrders !== null) {
        let orders;
        try {
            orders = JSON.parse(storedOrders);
        } catch (error) {
            if (error instanceof SyntaxError) {
                console.error("El registro de pedidos no tiene un formato JSON válido.", error);
                return null;
            }
            throw error;
        }

        if (!orders || typeof orders !== "object" || Array.isArray(orders)) {
            console.error('Los datos guardados en "demoOrders" no tienen el formato esperado.');
            return null;
        }

        if (Object.prototype.hasOwnProperty.call(orders, requestedOrderId)) {
            return orders[requestedOrderId];
        }
    }

    const legacyOrder = localStorage.getItem("demoOrder");
    if (legacyOrder === null) return null;

    try {
        const order = JSON.parse(legacyOrder);
        return order?.id === requestedOrderId ? order : null;
    } catch (error) {
        if (error instanceof SyntaxError) {
            console.error("El pedido demostrativo heredado no tiene un formato JSON válido.", error);
            return null;
        }
        throw error;
    }
}

function showMissingOrder() {
    confirmationIcon.hidden = true;
    confirmationTitle.textContent = "No hay un pedido válido";
    confirmationMessage.textContent = "No encontramos un pedido demostrativo para mostrar. Puedes regresar al inicio o explorar el catálogo.";
    orderDetails.hidden = true;
}

function createProductRow(product) {
    const row = document.createElement("li");
    row.className = "order-product";

    const productInfo = document.createElement("div");
    productInfo.className = "order-product-info";

    const name = document.createElement("strong");
    name.className = "order-product-name";
    name.textContent = product.name;

    const quantity = document.createElement("small");
    quantity.textContent = `${product.quantity} × ${formatCOP(product.price)}`;

    const subtotal = document.createElement("span");
    subtotal.className = "order-product-subtotal";
    subtotal.textContent = formatCOP(product.subtotal);

    productInfo.append(name, quantity);
    row.append(productInfo, subtotal);
    return row;
}

function showOrder(order) {
    confirmationIcon.hidden = false;
    confirmationTitle.textContent = "¡Pedido demostrativo registrado!";
    confirmationMessage.textContent = "Este pedido es una demostración. No se realizó ningún cobro ni se envió un correo.";
    orderId.textContent = order.id;
    orderProducts.textContent = "";
    order.products.forEach((product) => {
        orderProducts.appendChild(createProductRow(product));
    });
    orderTotal.textContent = `${formatCOP(order.total)} COP`;
    orderDetails.hidden = false;
}

const requestedOrderId = new URLSearchParams(window.location.search).get("orderId");
const order = readOrder(requestedOrderId);
if (isValidOrder(order) && order.id === requestedOrderId) {
    showOrder(order);
} else {
    showMissingOrder();
}
