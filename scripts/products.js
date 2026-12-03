import { renderProductCards } from "./product-card.js";
import { addToCart, getCart } from "./cart-storage.js";

async function initProductsPage() {
  const grid = document.querySelector(".catalog-grid");

  try {
    const [productsResponse, filtersResponse] = await Promise.all([
      fetch("http://localhost:5000/api/products"),
      fetch("http://localhost:5000/api/filters"),
    ]);

    if (!productsResponse.ok || !filtersResponse.ok) {
      throw new Error("Не удалось получить данные с сервера");
    }

    const [productsData, filters] = await Promise.all([
      productsResponse.json(),
      filtersResponse.json(),
    ]);

    if (!Array.isArray(productsData) || !filters) {
      throw new Error("Некорректная структура данных API");
    }

    const products = productsData.map((product) => ({
      ...product,
      price: Number(product.price),
      oldPrice: product.oldPrice === null ? null : Number(product.oldPrice),
    }));

    function updateCartButtons() {
      const cart = getCart();

      document
        .querySelectorAll('.catalog-grid [data-action="add-to-cart"]')
        .forEach((button) => {
          const card = button.closest(".product-card");
          const productId = Number(card.dataset.id);

          const isInCart = cart.some(
            (product) => Number(product.id) === productId,
          );

          if (isInCart) {
            button.textContent = "Уже в корзине";
          } else {
            button.textContent = "Добавить в корзину";
          }
        });
    }

    renderProductCards(products, grid);
    updateCartButtons();

    document.dispatchEvent(
      new CustomEvent("products:rendered", {
        detail: { filters },
      }),
    );

    grid.addEventListener("click", (event) => {
      const button = event.target.closest('[data-action="add-to-cart"]');

      if (!button) return;

      const token = localStorage.getItem("token");
      const user = localStorage.getItem("user");

      if (!token || !user) {
        alert("Чтобы добавить товар в корзину, необходимо войти в аккаунт");
        window.location.href = "./login.html";
        return;
      }

      const card = button.closest(".product-card");
      const productId = Number(card.dataset.id);

      const product = products.find((item) => Number(item.id) === productId);

      if (!product) return;

      const isAdded = addToCart(product);

      if (isAdded === null) {
        alert("Необходимо авторизоваться");
        window.location.href = "./login.html";
        return;
      }

      button.textContent = isAdded ? "Добавлено" : "Уже в корзине";
    });
  } catch (error) {
    console.error("Ошибка загрузки каталога:", error);

    if (grid) {
      grid.textContent =
        "Не удалось загрузить товары. Попробуйте обновить страницу.";
    }
  }
}

initProductsPage();
