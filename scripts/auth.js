/* Показать или скрыть пароль */
function initPasswordToggles(form) {
  const icons = form.querySelectorAll(".auth-password__icon");

  icons.forEach((icon) => {
    icon.addEventListener("click", () => {
      const input = icon.previousElementSibling;

      if (!(input instanceof HTMLInputElement)) return;

      const isHidden = input.type === "password";

      input.type = isHidden ? "text" : "password";

      icon.src = isHidden
        ? "../assets/images/icons/eye-icon.svg"
        : "../assets/images/icons/eye_hidden-icon.svg";

      icon.alt = isHidden ? "Скрыть пароль" : "Показать пароль";
    });
  });
}

/* Проверка совпадения паролей */
function initPasswordMatch(form) {
  const password = form.querySelector('[name="password"]');
  const repeat = form.querySelector('[name="password-repeat"]');

  if (!password || !repeat) return;

  function validatePasswordMatch() {
    const mismatch = repeat.value !== "" && repeat.value !== password.value;

    repeat.setCustomValidity(mismatch ? "Пароли не совпадают" : "");
  }

  password.addEventListener("input", validatePasswordMatch);
  repeat.addEventListener("input", validatePasswordMatch);
}

function resetPasswordToggles(form) {
  form.querySelectorAll(".auth-password__icon").forEach((icon) => {
    const input = icon.previousElementSibling;

    if (!(input instanceof HTMLInputElement)) return;

    input.type = "password";
    icon.src = "../assets/images/icons/eye_hidden-icon.svg";
    icon.alt = "Показать пароль";
  });
}


/* Обработка отправки формы */
function initFormSubmit(form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const formData = new FormData(form);

    const isRegistration =
      form.querySelector('[name="password-repeat"]') !== null;

    const userData = isRegistration
      ? {
          name: formData.get("name"),
          login: formData.get("login"),
          email: formData.get("email"),
          password: formData.get("password"),
        }
      : {
          login: formData.get("login"),
          email: formData.get("email"),
          password: formData.get("password"),
        };

    const url = isRegistration
      ? "http://localhost:5000/api/register"
      : "http://localhost:5000/api/login";

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(userData),
      });

      const result = await response.json();

      if (!response.ok) {
        alert(result.message || "Произошла ошибка");
        return;
      }

      if (!isRegistration) {
        localStorage.setItem("token", result.token);
        localStorage.setItem("user", JSON.stringify(result.user));

        window.location.href = "./profile.html";
        return;
      }
      alert(result.message);

      form.reset();
      resetPasswordToggles(form);

      const repeat = form.querySelector('[name="password-repeat"]');

      if (repeat) {
        repeat.setCustomValidity("");
      }
    } catch (error) {
      console.error("Ошибка отправки формы:", error);
      alert("Не удалось связаться с сервером");
    }
  });
}


/* Инициализация форм авторизации */
function initAuthForms() {
  document.querySelectorAll(".form-auth").forEach((form) => {
    initPasswordToggles(form);
    initPasswordMatch(form);
    initFormSubmit(form);
  });
}

initAuthForms();
