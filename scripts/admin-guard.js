const adminLayout = document.querySelector(".admin-layout");
const token = localStorage.getItem("token");

async function checkAdminAccess() {
  if (!token) {
    window.location.replace("./login.html");
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      window.location.replace("./login.html");
      return;
    }

    if (!response.ok) {
      throw new Error("Не удалось проверить права доступа");
    }

    const user = await response.json();

    if (user.role !== "admin") {
      window.location.replace("../index.html");
      return;
    }

    adminLayout.style.visibility = "visible";
  } catch (error) {
    console.error("Ошибка проверки доступа:", error);

    alert("Не удалось проверить права доступа. Попробуйте позже.");
    window.location.replace("../index.html");
  }
}

checkAdminAccess();
