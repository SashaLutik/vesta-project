import { getCart, removeFromCart, saveCart } from "./cart-storage.js";
import { formatPrice } from "./product-card.js";

const token = localStorage.getItem("token");
const user = localStorage.getItem("user");

if (!token || !user) {
  sessionStorage.removeItem("editingOrderId");
  sessionStorage.removeItem("editingOrderItems");

  window.location.replace("./login.html");
}

const cartItems = document.querySelector("#cart-items");
const cartEmpty = document.querySelector("#cart-empty");
const cartTotal = document.querySelector("#cart-total");
const checkoutButton = document.querySelector("#checkout-button");
const editingOrderId = sessionStorage.getItem("editingOrderId");
const isEditingOrder = Boolean(editingOrderId);

let editingOrderItems = [];

if (isEditingOrder) {
  try {
    editingOrderItems = JSON.parse(
      sessionStorage.getItem("editingOrderItems") || "[]",
    );
  } catch (error) {
    console.error("Ошибка загрузки редактируемого заказа:", error);
  }
}

function getDisplayedItems() {
  return isEditingOrder ? editingOrderItems : getCart();
}

function createCartItem(product) {
  const item = document.createElement("div");
  item.className = "product-item";

  const card = document.createElement("div");
  card.className = "product-card";

  const imageContainer = document.createElement("div");
  imageContainer.className = "product-card__image-container";

  if (product.isSale && product.discount) {
    const discount = document.createElement("span");
    discount.className = "product-card__discount-badge";
    discount.textContent = `-${product.discount}%`;
    imageContainer.append(discount);
  }

  const image = document.createElement("img");
  image.className = "product-card__image";
  image.src = product.image;
  image.alt = product.name;
  image.width = 80;
  image.height = 80;

  imageContainer.append(image);

  const content = document.createElement("div");
  content.className = "product-inner__content";

  const top = document.createElement("div");
  top.className = "product-card__top";

  const price = document.createElement("h4");
  price.className = "product-card__price";
  price.textContent = formatPrice(product.price);

  top.append(price);

  if (product.isSale && product.oldPrice) {
    const oldPrice = document.createElement("h4");
    oldPrice.className = "product-card__old-price";
    oldPrice.textContent = formatPrice(product.oldPrice);
    top.append(oldPrice);
  }

  const bottom = document.createElement("div");
  bottom.className = "product-card__bottom";

  const brand = document.createElement("p");
  brand.className = "product-card__brand small-text";
  brand.textContent = product.brand;

  const name = document.createElement("p");
  name.className = "product-card__name";
  name.textContent = product.name;

  bottom.append(brand, name);
  content.append(top, bottom);
  card.append(imageContainer, content);

  const actions = document.createElement("div");
  actions.className = "product-action";

  const deleteButton = document.createElement("button");
  deleteButton.className = "button button--theme_primary";
  deleteButton.type = "button";
  deleteButton.dataset.action = "remove-from-cart";
  deleteButton.dataset.id = product.id;
  deleteButton.textContent = "Удалить из корзины";

  actions.append(deleteButton);
  item.append(card, actions);

  return item;
}

/* Оформление заказа или сохранение изменений */
checkoutButton.addEventListener("click", async () => {
  const cart = getDisplayedItems();

  if (cart.length === 0) {
    alert("В заказе должен быть хотя бы один товар");
    return;
  }

  try {
    checkoutButton.disabled = true;

    const response = await fetch(
      isEditingOrder
        ? `http://localhost:5000/api/orders/${editingOrderId}`
        : "http://localhost:5000/api/orders",
      {
        method: isEditingOrder ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: cart.map((product) => ({
            id: product.id,
          })),
        }),
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Не удалось сохранить заказ");
    }

    if (isEditingOrder) {
      sessionStorage.removeItem("editingOrderId");
      sessionStorage.removeItem("editingOrderItems");

      alert("Заказ успешно обновлён!");
    } else {
      saveCart([]);
      alert("Заказ успешно оформлен!");
    }

    window.location.href = "./orders.html";
  } catch (error) {
    console.error("Ошибка сохранения заказа:", error);
    alert(error.message);
  } finally {
    checkoutButton.disabled = getDisplayedItems().length === 0;
  }
});

function renderCart() {
  const cart = getDisplayedItems();

  checkoutButton.disabled = cart.length === 0;

  checkoutButton.textContent = isEditingOrder
    ? "Сохранить изменения"
    : "Оформить заказ";

  cartItems.replaceChildren();

  if (cart.length === 0) {
    cartEmpty.hidden = false;
    cartTotal.textContent = formatPrice(0);
    return;
  }

  cartEmpty.hidden = true;

  const fragment = document.createDocumentFragment();

  cart.forEach((product) => {
    fragment.append(createCartItem(product));
  });

  cartItems.append(fragment);

  const total = cart.reduce((sum, product) => sum + Number(product.price), 0);

  cartTotal.textContent = formatPrice(total);
}

cartItems.addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="remove-from-cart"]');

  if (!button) return;

  if (isEditingOrder) {
    editingOrderItems = editingOrderItems.filter(
      (product) => Number(product.id) !== Number(button.dataset.id),
    );

    sessionStorage.setItem(
      "editingOrderItems",
      JSON.stringify(editingOrderItems),
    );
  } else {
    removeFromCart(button.dataset.id);
  }

  renderCart();
});

renderCart();
