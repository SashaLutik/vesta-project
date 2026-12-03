document.addEventListener("DOMContentLoaded", async () => {
  const token = localStorage.getItem("token");

  if (!token) {
    window.location.href = "./login.html";
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      window.location.href = "./login.html";
      return;
    }

    const user = await response.json();

    document.querySelector("#profile-login").textContent = user.login;
    document.querySelector("#profile-email").textContent = user.email;

    document.querySelector("#profile-name").textContent = user.name;
    document.querySelector("#profile-login-value").textContent = user.login;
    document.querySelector("#profile-email-value").textContent = user.email;

    /* Выход из аккаунта */
    document.querySelector("#logout-button").addEventListener("click", () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      window.location.href = "./login.html";
    });
  } catch (error) {
    console.error("Ошибка загрузки профиля:", error);
    alert("Не удалось загрузить данные профиля");
  }
});
