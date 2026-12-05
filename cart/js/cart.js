document.addEventListener('DOMContentLoaded', () => {
  const cartItems = document.querySelector('.cart-items')
  const subtotalEl = document.querySelector('.subtotal')
  const totalEl = document.querySelector('.total-amount')
  const shippingCost = 0
  const catalogBase = new URL('../catalogo/', document.baseURI)
  let cart = readCart()

  if (!cartItems) {
    throw new Error('No se encontró el contenedor de productos del carrito.')
  }

  function readCart() {
    const storedCart = localStorage.getItem('cart')
    if (storedCart === null) return []

    const parsedCart = JSON.parse(storedCart)
    if (!Array.isArray(parsedCart)) {
      throw new TypeError('Los datos guardados en "cart" deben ser una lista.')
    }

    return parsedCart
  }

  function getQuantity(item) {
    const quantity = Number(item.quantity)
    return Number.isInteger(quantity) && quantity >= 0 ? quantity : 1
  }

  function getPrice(item) {
    const price = Number(item.price)
    return Number.isFinite(price) ? price : 0
  }

  function formatCOP(value) {
    return value.toLocaleString('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    })
  }

  function updateTotals() {
    const subtotal = cart.reduce(
      (sum, item) => sum + getPrice(item) * getQuantity(item),
      0,
    )

    if (subtotalEl) subtotalEl.textContent = formatCOP(subtotal)
    if (totalEl) totalEl.textContent = formatCOP(subtotal + shippingCost)
  }

  function createProductRow(item, index) {
    const product = document.createElement('article')
    product.className = 'product'
    product.dataset.cartIndex = index
    product.dataset.price = getPrice(item)

    const media = document.createElement('div')
    media.className = 'product-media'

    if (item.image) {
      const image = document.createElement('img')
      image.src = new URL(String(item.image), catalogBase).href
      image.alt = item.name || 'Producto'
      media.appendChild(image)
    }

    const body = document.createElement('div')
    body.className = 'product-body'

    const details = document.createElement('div')
    const title = document.createElement('h2')
    title.className = 'product-title'
    title.textContent = item.name || 'Producto'
    details.appendChild(title)

    if (item.description) {
      const description = document.createElement('p')
      description.className = 'product-desc'
      description.textContent = item.description
      details.appendChild(description)
    }

    const controls = document.createElement('div')
    controls.className = 'product-controls'

    const quantityControls = document.createElement('div')
    quantityControls.className = 'qty'

    const decreaseButton = document.createElement('button')
    decreaseButton.className = 'qty-btn dec'
    decreaseButton.type = 'button'
    decreaseButton.textContent = '−'

    const quantityInput = document.createElement('input')
    quantityInput.className = 'qty-input'
    quantityInput.type = 'number'
    quantityInput.min = '0'
    quantityInput.value = getQuantity(item)
    quantityInput.setAttribute('aria-label', `Cantidad de ${item.name || 'producto'}`)

    const increaseButton = document.createElement('button')
    increaseButton.className = 'qty-btn inc'
    increaseButton.type = 'button'
    increaseButton.textContent = '+'

    quantityControls.append(decreaseButton, quantityInput, increaseButton)

    const price = document.createElement('span')
    price.className = 'price'
    price.textContent = `${formatCOP(getPrice(item))} COP`

    const removeButton = document.createElement('button')
    removeButton.className = 'remove'
    removeButton.type = 'button'
    removeButton.setAttribute('aria-label', `Eliminar ${item.name || 'producto'}`)
    removeButton.textContent = '🗑️'

    controls.append(quantityControls, price, removeButton)
    body.append(details, controls)
    product.append(media, body)

    return product
  }

  function renderCart() {
    cartItems.textContent = ''

    if (cart.length === 0) {
      const emptyMessage = document.createElement('p')
      emptyMessage.className = 'secondary-text'
      emptyMessage.textContent = 'Tu carrito está vacío.'
      cartItems.appendChild(emptyMessage)
    } else {
      cart.forEach((item, index) => {
        cartItems.appendChild(createProductRow(item, index))
      })
    }

    updateTotals()
  }

  function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart))
    updateTotals()
  }

  function updateQuantity(index, quantity, input) {
    if (quantity === 0) {
      cart.splice(index, 1)
      saveCart()
      renderCart()
      return
    }

    cart[index].quantity = quantity
    input.value = quantity
    saveCart()
  }

  cartItems.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null
    const button = target?.closest('button')
    const product = button?.closest('.product')
    const index = Number(product?.dataset.cartIndex)

    if (!button || !Number.isInteger(index) || !cart[index]) return

    if (button.classList.contains('remove')) {
      cart.splice(index, 1)
      saveCart()
      renderCart()
      return
    }

    const input = product.querySelector('.qty-input')
    const nextQuantity = getQuantity(cart[index]) + (
      button.classList.contains('inc') ? 1 : button.classList.contains('dec') ? -1 : 0
    )

    if (nextQuantity === getQuantity(cart[index])) return

    updateQuantity(index, Math.max(0, nextQuantity), input)
  })

  cartItems.addEventListener('change', (event) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target?.matches('.qty-input')) return

    const product = target.closest('.product')
    const index = Number(product?.dataset.cartIndex)
    if (!Number.isInteger(index) || !cart[index]) return

    const quantity = Number.parseInt(target.value, 10)
    updateQuantity(index, Number.isFinite(quantity) ? Math.max(0, quantity) : 0, target)
  })

  function syncCart() {
    cart = readCart()
    renderCart()
  }

  window.addEventListener('pageshow', syncCart)
  window.addEventListener('storage', (event) => {
    if (event.key === 'cart' || event.key === null) syncCart()
  })

  renderCart()
})
