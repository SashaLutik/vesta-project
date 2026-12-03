import { formatPrice } from "./product-card.js";

/* Элементы страницы */
const ordersList = document.querySelector("#orders-list");
const ordersEmpty = document.querySelector("#orders-empty");

/* Создание карточки заказа */
function createOrderCard(order) {
  const article = document.createElement("article");
  article.className = "order";

  const content = document.createElement("div");
  content.className = "order-content";

  const orderNumber = document.createElement("p");
  orderNumber.className = "order-num";
  orderNumber.textContent = `Заказ № ${order.id}`;

  const progress = document.createElement("small");
  progress.className = "order-progress";
  progress.textContent = order.status;

  const products = document.createElement("div");
  products.className = "order-products";

  order.items.forEach((product) => {
    const productName = document.createElement("p");
    productName.className = "product-card__name";
    productName.textContent = product.name;

    products.append(productName);
  });

  content.append(orderNumber, progress, products);

  const right = document.createElement("div");
  right.className = "order-right";

  const total = document.createElement("p");
  total.textContent = `Итого: ${formatPrice(Number(order.total_price))}`;

  const actions = document.createElement("div");
  actions.className = "order-actions";

  if (order.status === "Ожидает подтверждения") {
    const cancelButton = document.createElement("button");
    const editButton = document.createElement("button");

    editButton.className = "button button--theme_dark";
    editButton.textContent = "Изменить";

    editButton.addEventListener("click", () => {
      sessionStorage.setItem("editingOrderId", order.id);

      sessionStorage.setItem("editingOrderItems", JSON.stringify(order.items));

      window.location.href = "./cart.html";
    });

    actions.append(editButton);

    cancelButton.className = "button button--theme_primary";
    cancelButton.textContent = "Отменить";

    cancelButton.addEventListener("click", async () => {
      const confirmed = confirm(
        `Вы действительно хотите отменить заказ № ${order.id}?`,
      );

      if (!confirmed) return;

      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `http://localhost:5000/api/orders/${order.id}/cancel`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Не удалось отменить заказ");
        }

        progress.textContent = result.order.status;

        actions.replaceChildren();
      } catch (error) {
        console.error("Ошибка отмены заказа:", error);
        alert(error.message);
      }
    });

    actions.append(cancelButton);
  }

  right.append(total, actions);
  article.append(content, right);

  return article;
}

/* Загрузка заказов */
async function loadOrders() {
  const token = localStorage.getItem("token");

  if (!token) {
    window.location.href = "./login.html";
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/orders/my", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Не удалось загрузить заказы");
    }

    if (result.length === 0) {
      ordersEmpty.hidden = false;
      return;
    }

    const fragment = document.createDocumentFragment();

    result.forEach((order) => {
      fragment.append(createOrderCard(order));
    });

    ordersList.replaceChildren(fragment);
  } catch (error) {
    console.error("Ошибка загрузки заказов:", error);
    alert(error.message);
  }
}

loadOrders();
