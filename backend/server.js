const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

/* Подключение к PostgreSQL */
const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

/* Проверка JWT-токена */
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      message: "Необходима авторизация",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(403).json({
      message: "Недействительный или просроченный токен",
    });
  }
}

/* Проверка роли администратора */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      message: "Недостаточно прав доступа",
    });
  }

  next();
}

/* ------ */
/* Регистрация пользователя */
app.post("/api/register", async (req, res) => {
  const { name, login, email, password } = req.body;

  if (!name || !login || !email || !password) {
    return res.status(400).json({
      message: "Заполните все обязательные поля",
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      message: "Пароль должен содержать не менее 8 символов",
    });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedLogin = login.trim();

    /* Проверка существования пользователя */
    const existingUser = await pool.query(
      `SELECT id FROM users
             WHERE email = $1 OR login = $2`,
      [normalizedEmail, normalizedLogin],
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        message: "Пользователь с таким логином или email уже существует",
      });
    }

    /* Хеширование пароля */
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, login, email, password_hash)
             VALUES ($1, $2, $3, $4)
             RETURNING id, name, login, email, role, created_at`,
      [name.trim(), normalizedLogin, normalizedEmail, passwordHash],
    );

    res.status(201).json({
      message: "Регистрация прошла успешно",
      user: result.rows[0],
    });
  } catch (error) {
    console.error("Ошибка регистрации:", error.message);

    res.status(500).json({
      message: "Не удалось зарегистрировать пользователя",
    });
  }
});

/* Авторизация пользователя */
app.post("/api/login", async (req, res) => {
  const { login, email, password } = req.body;

  if (!login || !email || !password) {
    return res.status(400).json({
      message: "Заполните все поля",
    });
  }

  try {
    const normalizedLogin = login.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const result = await pool.query(
      `SELECT id, name, login, email, password_hash, role
     FROM users
     WHERE login = $1 AND email = $2`,
      [normalizedLogin, normalizedEmail],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "Неверный email или пароль",
      });
    }

    const user = result.rows[0];

    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Неверный email или пароль",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "24h" },
    );

    res.status(200).json({
      message: "Авторизация прошла успешно",
      token,
      user: {
        id: user.id,
        name: user.name,
        login: user.login,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Ошибка авторизации:", error.message);

    res.status(500).json({
      message: "Не удалось выполнить авторизацию",
    });
  }
});

/* Получение данных авторизованного пользователя */
app.get("/api/me", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, login, email, role, created_at
       FROM users
       WHERE id = $1`,
      [req.user.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Пользователь не найден",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка получения пользователя:", error.message);

    res.status(500).json({
      message: "Не удалось получить данные пользователя",
    });
  }
});
/* ------ */

/* ------ */
/* Получение всех товаров */
app.get("/api/products", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT
                p.id,
                p.name,
                p.brand,
                p.price,
                p.old_price AS "oldPrice",
                p.discount,
                p.image,
                p.color,
                p.material,
                p.gender,
                p.is_sale AS "isSale",
                COALESCE(
                    json_agg(c.slug) FILTER (WHERE c.id IS NOT NULL),
                    '[]'::json
                ) AS category
            FROM products p
            LEFT JOIN product_categories pc ON p.id = pc.product_id
            LEFT JOIN categories c ON pc.category_id = c.id
            GROUP BY p.id
            ORDER BY p.id;
        `);

    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка получения товаров:", error.message);

    res.status(500).json({
      message: "Не удалось получить список товаров",
    });
  }
});

/* Получение одного товара по ID */
app.get("/api/products/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
            SELECT
                p.id,
                p.name,
                p.brand,
                p.price,
                p.old_price AS "oldPrice",
                p.discount,
                p.image,
                p.color,
                p.material,
                p.gender,
                p.is_sale AS "isSale",
                COALESCE(
                    json_agg(c.slug) FILTER (WHERE c.id IS NOT NULL),
                    '[]'::json
                ) AS category
            FROM products p
            LEFT JOIN product_categories pc ON p.id = pc.product_id
            LEFT JOIN categories c ON pc.category_id = c.id
            WHERE p.id = $1
            GROUP BY p.id;
        `,
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Товар не найден",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка получения товара:", error.message);

    res.status(500).json({
      message: "Не удалось получить товар",
    });
  }
});
/* ------ */

/* ------ */
/* Создание нового товара */
app.post("/api/products", authenticateToken, requireAdmin, async (req, res) => {
  const {
    name,
    brand,
    price,
    oldPrice = null,
    discount = null,
    image,
    color = [],
    material = [],
    gender = [],
    isSale = false,
    category = [],
  } = req.body;

  if (!name || !brand || price === undefined || !image) {
    return res.status(400).json({
      message: "Заполните обязательные поля: name, brand, price, image",
    });
  }

  if (
    !Array.isArray(category) ||
    !Array.isArray(color) ||
    !Array.isArray(material) ||
    !Array.isArray(gender)
  ) {
    return res.status(400).json({
      message: "Категории, цвета, материалы и пол должны быть массивами",
    });
  }

  if (!Number.isFinite(Number(price)) || Number(price) < 0) {
    return res.status(400).json({
      message: "Цена должна быть неотрицательным числом",
    });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const categoryResult = await client.query(
      "SELECT id, slug FROM categories WHERE slug = ANY($1::text[])",
      [category],
    );

    if (categoryResult.rows.length !== category.length) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Одна или несколько категорий не найдены",
      });
    }

    const productResult = await client.query(
      `
            INSERT INTO products (
                name,
                brand,
                price,
                old_price,
                discount,
                image,
                color,
                material,
                gender,
                is_sale
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING id;
        `,
      [
        name,
        brand,
        price,
        oldPrice,
        discount,
        image,
        color,
        material,
        gender,
        isSale,
      ],
    );

    const productId = productResult.rows[0].id;

    const categoryIds = categoryResult.rows.map((item) => item.id);

    if (categoryIds.length > 0) {
      await client.query(
        `
                INSERT INTO product_categories (product_id, category_id)
                SELECT $1, unnest($2::int[]);
            `,
        [productId, categoryIds],
      );
    }

    const newProduct = await client.query(
      `
            SELECT
                p.id,
                p.name,
                p.brand,
                p.price,
                p.old_price AS "oldPrice",
                p.discount,
                p.image,
                p.color,
                p.material,
                p.gender,
                p.is_sale AS "isSale",
                COALESCE(
                    json_agg(c.slug) FILTER (WHERE c.id IS NOT NULL),
                    '[]'::json
                ) AS category
            FROM products p
            LEFT JOIN product_categories pc ON p.id = pc.product_id
            LEFT JOIN categories c ON pc.category_id = c.id
            WHERE p.id = $1
            GROUP BY p.id;
        `,
      [productId],
    );

    await client.query("COMMIT");

    res.status(201).json(newProduct.rows[0]);
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    console.error("Ошибка создания товара:", error.message);

    res.status(500).json({
      message: "Не удалось создать товар",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

/* Редактирование товара */
app.put(
  "/api/products/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { id } = req.params;

    const {
      name,
      brand,
      price,
      oldPrice = null,
      discount = null,
      image,
      color = [],
      material = [],
      gender = [],
      isSale = false,
      category = [],
    } = req.body;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        message: "Некорректный ID товара",
      });
    }

    if (!name || !brand || price === undefined || !image) {
      return res.status(400).json({
        message: "Заполните обязательные поля",
      });
    }

    if (
      !Array.isArray(category) ||
      !Array.isArray(color) ||
      !Array.isArray(material) ||
      !Array.isArray(gender)
    ) {
      return res.status(400).json({
        message: "Категории, цвета, материалы и пол должны быть массивами",
      });
    }

    if (!Number.isFinite(Number(price)) || Number(price) < 0) {
      return res.status(400).json({
        message: "Цена должна быть неотрицательным числом",
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query("BEGIN");

      const existingProduct = await client.query(
        "SELECT id FROM products WHERE id = $1",
        [id],
      );

      if (existingProduct.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Товар не найден",
        });
      }

      const categoryResult = await client.query(
        "SELECT id, slug FROM categories WHERE slug = ANY($1::text[])",
        [category],
      );

      if (categoryResult.rows.length !== category.length) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: "Одна или несколько категорий не найдены",
        });
      }

      await client.query(
        `
            UPDATE products
            SET
                name = $1,
                brand = $2,
                price = $3,
                old_price = $4,
                discount = $5,
                image = $6,
                color = $7,
                material = $8,
                gender = $9,
                is_sale = $10
            WHERE id = $11;
        `,
        [
          name,
          brand,
          price,
          oldPrice,
          discount,
          image,
          color,
          material,
          gender,
          isSale,
          id,
        ],
      );

      await client.query(
        "DELETE FROM product_categories WHERE product_id = $1",
        [id],
      );

      const categoryIds = categoryResult.rows.map((item) => item.id);

      if (categoryIds.length > 0) {
        await client.query(
          `
                INSERT INTO product_categories (product_id, category_id)
                SELECT $1, unnest($2::int[]);
            `,
          [id, categoryIds],
        );
      }

      const updatedProduct = await client.query(
        `
            SELECT
                p.id,
                p.name,
                p.brand,
                p.price,
                p.old_price AS "oldPrice",
                p.discount,
                p.image,
                p.color,
                p.material,
                p.gender,
                p.is_sale AS "isSale",
                COALESCE(
                    json_agg(c.slug) FILTER (WHERE c.id IS NOT NULL),
                    '[]'::json
                ) AS category
            FROM products p
            LEFT JOIN product_categories pc ON p.id = pc.product_id
            LEFT JOIN categories c ON pc.category_id = c.id
            WHERE p.id = $1
            GROUP BY p.id;
        `,
        [id],
      );

      await client.query("COMMIT");

      res.json(updatedProduct.rows[0]);
    } catch (error) {
      if (client) {
        await client.query("ROLLBACK");
      }

      console.error("Ошибка редактирования товара:", error.message);

      res.status(500).json({
        message: "Не удалось обновить товар",
      });
    } finally {
      if (client) {
        client.release();
      }
    }
  },
);

/* Удаление товара */
app.delete(
  "/api/products/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        message: "Некорректный ID товара",
      });
    }

    try {
      const result = await pool.query(
        "DELETE FROM products WHERE id = $1 RETURNING id, name",
        [id],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Товар не найден",
        });
      }

      res.json({
        message: "Товар успешно удалён",
        product: result.rows[0],
      });
    } catch (error) {
      console.error("Ошибка удаления товара:", error.message);

      res.status(500).json({
        message: "Не удалось удалить товар",
      });
    }
  },
);
/* ------ */

/* ------ */
/* Получение всех категорий */
app.get("/api/categories", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT
                id,
                name,
                slug
            FROM categories
            ORDER BY id;
        `);

    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка получения категорий:", error.message);

    res.status(500).json({
      message: "Не удалось получить список категорий",
    });
  }
});

/* Получение данных для фильтров */
app.get("/api/filters", async (req, res) => {
  try {
    const [categoriesResult, colorsResult, brandsResult, materialsResult] =
      await Promise.all([
        pool.query(`
                SELECT
                    slug AS value,
                    name AS label
                FROM categories
                ORDER BY id;
            `),

        pool.query(`
                SELECT
                    item.value,
                    MIN(p.id) AS first_id
                FROM products p
                CROSS JOIN LATERAL unnest(p.color) AS item(value)
                GROUP BY item.value
                ORDER BY first_id;
            `),

        pool.query(`
                SELECT DISTINCT
                    LOWER(brand) AS value,
                    brand AS label
                FROM products
                ORDER BY value;
            `),

        pool.query(`
                SELECT DISTINCT item.value
                FROM products p
                CROSS JOIN LATERAL unnest(p.material) AS item(value);
            `),
      ]);

    const materialsOrder = [
      "вискоза",
      "меринос",
      "хлопок",
      "полиэстер",
      "шерсть",
      "нейлон",
      "велюр",
      "кожа",
      "эластан",
    ];

    const materials = materialsResult.rows
      .map((item) => item.value)
      .sort((a, b) => materialsOrder.indexOf(a) - materialsOrder.indexOf(b))
      .map((value) => ({
        value,
        label: value.charAt(0).toUpperCase() + value.slice(1),
      }));

    const brands = brandsResult.rows.map((item) => ({
      value: item.value,
      label: item.label
        .toLowerCase()
        .replace(/\b\p{L}/gu, (letter) => letter.toUpperCase()),
    }));

    res.json({
      category: categoriesResult.rows,

      gender: [
        { value: "all", label: "Все", type: "radio" },
        { value: "женское", label: "Женское", type: "radio" },
        { value: "мужское", label: "Мужское", type: "radio" },
      ],

      color: colorsResult.rows.map((item) => ({
        value: item.value,
        label: item.value.charAt(0).toUpperCase() + item.value.slice(1),
      })),

      brand: brands,

      material: materials,
    });
  } catch (error) {
    console.error("Ошибка получения фильтров:", error.message);

    res.status(500).json({
      message: "Не удалось получить данные фильтров",
    });
  }
});

/* Получение популярных товаров и товаров со скидками */
app.get("/api/featured", async (req, res) => {
  try {
    const [popularResult, saleResult] = await Promise.all([
      pool.query(`
                SELECT
                    id,
                    image,
                    brand,
                    name,
                    price,
                    old_price AS "oldPrice",
                    discount,
                    is_sale AS "isSale"
                FROM products
                WHERE is_popular = TRUE
                ORDER BY id;
            `),

      pool.query(`
                SELECT
                    id,
                    image,
                    brand,
                    name,
                    price,
                    old_price AS "oldPrice",
                    discount,
                    is_sale AS "isSale"
                FROM products
                WHERE is_sale = TRUE
                ORDER BY id
                LIMIT 4;
            `),
    ]);

    res.json({
      popular: popularResult.rows,
      sale: saleResult.rows,
    });
  } catch (error) {
    console.error("Ошибка получения подборок товаров:", error.message);

    res.status(500).json({
      message: "Не удалось получить подборки товаров",
    });
  }
});
/* ------ */

/* ------ */
/* Оформление заказа */
app.post("/api/orders", authenticateToken, async (req, res) => {
  const { items } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      message: "Корзина пуста",
    });
  }

  const productIds = [...new Set(items.map((item) => Number(item.id)))];

  if (productIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({
      message: "Некорректные данные товаров",
    });
  }

  let client;

  try {
    client = await pool.connect();

    await client.query("BEGIN");

    const productsResult = await client.query(
      `SELECT id, name, price
       FROM products
       WHERE id = ANY($1::int[])`,
      [productIds],
    );

    if (productsResult.rows.length !== productIds.length) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Один или несколько товаров не найдены",
      });
    }

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, total_price)
       SELECT $1, SUM(price)
       FROM products
       WHERE id = ANY($2::int[])
       RETURNING id, total_price, status, created_at`,
      [req.user.id, productIds],
    );

    const order = orderResult.rows[0];

    await client.query(
      `INSERT INTO order_items (order_id, product_id, price_at_purchase)
       SELECT $1, id, price
       FROM products
       WHERE id = ANY($2::int[])`,
      [order.id, productIds],
    );

    await client.query("COMMIT");

    res.status(201).json({
      message: "Заказ успешно оформлен",
      order: {
        ...order,
        items: productsResult.rows,
      },
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    console.error("Ошибка оформления заказа:", error.message);

    res.status(500).json({
      message: "Не удалось оформить заказ",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

/* Получение заказов текущего пользователя */
app.get("/api/orders/my", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         o.id,
         o.total_price,
         o.status,
         o.created_at,
         COALESCE(
           json_agg(
             json_build_object(
               'id', p.id,
               'name', p.name,
               'brand', p.brand,
               'image', p.image,
               'price', oi.price_at_purchase
             )
           ) FILTER (WHERE p.id IS NOT NULL),
           '[]'::json
         ) AS items
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.order_id
       LEFT JOIN products p ON oi.product_id = p.id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [req.user.id],
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка получения заказов:", error.message);

    res.status(500).json({
      message: "Не удалось получить заказы",
    });
  }
});

/* отмена заказа */
app.patch("/api/orders/:id/cancel", authenticateToken, async (req, res) => {
  const orderId = Number(req.params.id);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({
      message: "Некорректный номер заказа",
    });
  }

  try {
    const order = await pool.query(
      `SELECT id, status
       FROM orders
       WHERE id = $1 AND user_id = $2`,
      [orderId, req.user.id],
    );

    if (order.rows.length === 0) {
      return res.status(404).json({
        message: "Заказ не найден",
      });
    }

    if (order.rows[0].status !== "Ожидает подтверждения") {
      return res.status(400).json({
        message: "Этот заказ уже нельзя отменить",
      });
    }

    const result = await pool.query(
      `UPDATE orders
       SET status = 'Отменён'
       WHERE id = $1 AND user_id = $2
       RETURNING id, status`,
      [orderId, req.user.id],
    );

    res.json({
      message: "Заказ успешно отменён",
      order: result.rows[0],
    });
  } catch (error) {
    console.error("Ошибка отмены заказа:", error.message);

    res.status(500).json({
      message: "Не удалось отменить заказ",
    });
  }
});

/* редактирование заказа */
app.put("/api/orders/:id", authenticateToken, async (req, res) => {
  const orderId = Number(req.params.id);
  const { items } = req.body;

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({
      message: "Некорректный номер заказа",
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      message: "В заказе должен быть хотя бы один товар",
    });
  }

  const productIds = [...new Set(items.map((item) => Number(item.id)))];

  if (
    productIds.length !== items.length ||
    productIds.some((id) => !Number.isInteger(id) || id <= 0)
  ) {
    return res.status(400).json({
      message: "Некорректный список товаров",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const orderResult = await client.query(
      `SELECT id, status
       FROM orders
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [orderId, req.user.id],
    );

    if (orderResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Заказ не найден",
      });
    }

    if (orderResult.rows[0].status !== "Ожидает подтверждения") {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Этот заказ уже нельзя редактировать",
      });
    }

    const productsResult = await client.query(
      `SELECT id, name, brand, image, price
       FROM products
       WHERE id = ANY($1::int[])`,
      [productIds],
    );

    if (productsResult.rows.length !== productIds.length) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Некоторые товары не найдены",
      });
    }

    const totalPrice = productsResult.rows.reduce(
      (sum, product) => sum + Number(product.price),
      0,
    );

    await client.query("DELETE FROM order_items WHERE order_id = $1", [
      orderId,
    ]);

    for (const product of productsResult.rows) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, price_at_purchase)
         VALUES ($1, $2, $3)`,
        [orderId, product.id, product.price],
      );
    }

    const updatedOrder = await client.query(
      `UPDATE orders
       SET total_price = $1
       WHERE id = $2
       RETURNING id, total_price, status, created_at`,
      [totalPrice, orderId],
    );

    await client.query("COMMIT");

    res.json({
      message: "Заказ успешно обновлён",
      order: {
        ...updatedOrder.rows[0],
        items: productsResult.rows,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Ошибка редактирования заказа:", error.message);

    res.status(500).json({
      message: "Не удалось изменить заказ",
    });
  } finally {
    client.release();
  }
});
/* ------ */

/* ------ */
/* Получение всех заказов для админ-панели */
app.get(
  "/api/admin/orders",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          o.id,
          o.total_price,
          o.status,
          o.created_at,
          u.name AS user_name,
          u.login AS user_login,
          u.email AS user_email,
          COALESCE(
            json_agg(
              json_build_object(
                'id', p.id,
                'name', p.name,
                'brand', p.brand,
                'image', p.image,
                'price', oi.price_at_purchase
              )
            ) FILTER (WHERE p.id IS NOT NULL),
            '[]'::json
          ) AS items
        FROM orders o
        JOIN users u ON o.user_id = u.id
        LEFT JOIN order_items oi ON o.id = oi.order_id
        LEFT JOIN products p ON oi.product_id = p.id
        GROUP BY o.id, u.id
        ORDER BY o.created_at DESC;
      `);

      res.json(result.rows);
    } catch (error) {
      console.error("Ошибка получения всех заказов:", error.message);

      res.status(500).json({
        message: "Не удалось получить список заказов",
      });
    }
  },
);

/* Изменение статуса заказа администратором */
app.patch(
  "/api/admin/orders/:id/status",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const allowedStatuses = [
        "Ожидает подтверждения",
        "Подтверждён",
        "Отменён",
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: "Недопустимый статус заказа",
        });
      }

      const result = await pool.query(
        `UPDATE orders
         SET status = $1
         WHERE id = $2
         RETURNING id, status`,
        [status, id],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Заказ не найден",
        });
      }

      res.json({
        message: "Статус заказа успешно изменён",
        order: result.rows[0],
      });
    } catch (error) {
      console.error("Ошибка изменения статуса заказа:", error.message);
      res.status(500).json({
        message: "Не удалось изменить статус заказа",
      });
    }
  },
);
/* ------ */

/* Запуск */
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});
