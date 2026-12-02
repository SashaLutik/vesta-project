const cartKey = "vesta-cart";

export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(cartKey)) || [];
  } catch (error) {
    console.error("Ошибка:", error);
    return [];
  }
}

export function saveCart(cart) {
  localStorage.setItem(cartKey, JSON.stringify(cart));
}

export function addToCart(product) {
  const cart = getCart();

  const existingProduct = cart.some(
    (item) => Number(item.id) === Number(product.id),
  );

  if (existingProduct) return false;

  cart.push({
    id: product.id,
    name: product.name,
    brand: product.brand,
    price: product.price,
    oldPrice: product.oldPrice,
    discount: product.discount,
    image: product.image,
    isSale: product.isSale,
  });

  saveCart(cart);

  return true;
}

export function removeFromCart(productId) {
  const cart = getCart().filter(
    (item) => Number(item.id) !== Number(productId),
  );

  saveCart(cart);
}
