const ordersList = document.getElementById("orders-list");

const API_URL = "http://localhost:5000/api";

const orderStatuses = ["Ожидает подтверждения", "Подтверждён", "Отменён"];

const formatPrice = (value) => {
  return Number(value).toLocaleString("ru-RU") + " ₽";
};

const createCell = (className) => {
  const td = document.createElement("td");

  if (className) {
    td.className = className;
  }

  return td;
};

const loadOrders = async () => {
  try {
    const token = localStorage.getItem("token");

    const response = await fetch(`${API_URL}/admin/orders`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Не удалось загрузить заказы");
    }

    const orders = await response.json();

    ordersList.innerHTML = "";

    if (orders.length === 0) {
      const row = document.createElement("tr");
      const cell = createCell();

      cell.colSpan = 5;
      cell.textContent = "Заказов пока нет";

      row.append(cell);
      ordersList.append(row);

      return;
    }

    orders.forEach((order) => {
      const row = document.createElement("tr");

      const numberCell = createCell("order-num");
      numberCell.textContent = order.id;

      const userCell = createCell("user-data");

      const userName = document.createElement("p");
      userName.textContent = order.user_name;

      const userLogin = document.createElement("p");
      userLogin.textContent = order.user_login;

      const userEmail = document.createElement("p");
      userEmail.textContent = order.user_email;

      userCell.append(userName, userLogin, userEmail);

      const compositionCell = createCell("order-composition");

      order.items.forEach((item) => {
        const product = document.createElement("p");

        product.textContent = `${item.brand} — ${item.name}`;

        compositionCell.append(product);
      });

      const totalCell = createCell("total-amount");
      totalCell.textContent = formatPrice(order.total_price);

      const statusCell = createCell("order-status");
      const statusSelect = document.createElement("select");

      statusSelect.className = "order-stat";
      statusSelect.dataset.orderId = order.id;

      orderStatuses.forEach((status) => {
        const option = document.createElement("option");

        option.value = status;
        option.textContent = status;
        option.selected = status === order.status;

        statusSelect.append(option);
      });

      statusCell.append(statusSelect);

      row.append(numberCell, userCell, compositionCell, totalCell, statusCell);

      ordersList.append(row);
    });
  } catch (error) {
    console.error("Ошибка загрузки заказов:", error);

    ordersList.innerHTML = `
      <tr>
        <td colspan="5">Не удалось загрузить заказы</td>
      </tr>
    `;
  }
};

ordersList.addEventListener("change", async (event) => {
  const select = event.target;

  if (!select.classList.contains("order-stat")) {
    return;
  }

  const orderId = select.dataset.orderId;
  const newStatus = select.value;
  const previousStatus = select.dataset.previousStatus;

  const token = localStorage.getItem("token");

  select.disabled = true;

  try {
    const response = await fetch(`${API_URL}/admin/orders/${orderId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status: newStatus,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Не удалось изменить статус");
    }

    select.dataset.previousStatus = newStatus;

    alert("Статус заказа успешно изменён");
  } catch (error) {
    console.error("Ошибка изменения статуса:", error);

    select.value = previousStatus;

    alert(error.message);
  } finally {
    select.disabled = false;
  }
});

ordersList.addEventListener("focusin", (event) => {
  if (event.target.classList.contains("order-stat")) {
    event.target.dataset.previousStatus = event.target.value;
  }
});

loadOrders();
