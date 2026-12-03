function getCurrentUser() {
  const token = localStorage.getItem("token");
  const userData = localStorage.getItem("user");

  if (!token || !userData) return null;

  try {
    const user = JSON.parse(userData);

    if (!user.id) return null;

    return user;
  } catch (error) {
    console.error("Ошибка получения пользователя:", error);
    return null;
  }
}

function getCartKey() {
  const user = getCurrentUser();

  if (!user) return null;

  return `vesta-cart-${user.id}`;
}

export function getCart() {
  const cartKey = getCartKey();

  if (!cartKey) return [];

  try {
    return JSON.parse(localStorage.getItem(cartKey)) || [];
  } catch (error) {
    console.error("Ошибка загрузки корзины:", error);
    return [];
  }
}

export function saveCart(cart) {
  const cartKey = getCartKey();

  if (!cartKey) return;

  localStorage.setItem(cartKey, JSON.stringify(cart));
}

export function addToCart(product) {
  if (!getCurrentUser()) return null;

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
