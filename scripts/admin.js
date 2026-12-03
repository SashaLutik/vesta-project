const panelButtons = document.querySelectorAll("[data-panel]");
const panels = document.querySelectorAll("[data-content]");
const adminTitle = document.querySelector("[data-admin-title]");

panelButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const targetPanel = button.dataset.panel;

    panels.forEach((panel) => {
      panel.style.display =
        panel.dataset.content === targetPanel ? "block" : "none";
    });

    panelButtons.forEach((item) => {
      item.classList.remove("sidebar__link--active");
    });

    button.classList.add("sidebar__link--active");

    if (adminTitle) {
      adminTitle.textContent =
        targetPanel === "products" ? "Товары" : "Заказы";
    }
  });
});

const adminBurger = document.getElementById("admin-burger");
const adminSidebar = document.getElementById("sidebar");
const sidebarToggle = document.querySelector(".sidebar__toggle");
sidebarToggle.addEventListener("click", () => {
  adminSidebar.classList.remove("active");
  adminBurger.classList.add("is-open");
});
adminBurger.addEventListener("click", () => {
  adminSidebar.classList.toggle("active");
  adminBurger.classList.remove("is-open");
});
