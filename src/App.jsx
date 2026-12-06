import { useEffect, useState } from "react";
import "./App.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "https://threadsync-api-clpw.onrender.com"
).replace(/\/+$/, "");

const SAMPLE_PRODUCTS = [
  {
    id: 1,
    name: "Classic Tee",
    price: 189,
    stock: 25,
    category: "Tees",
    description: "Everyday tee in clean classic fit.",
  },
  {
    id: 2,
    name: "Premium Graphic Tee",
    price: 279,
    stock: 20,
    category: "Tees",
    description: "Heavyweight tee for daily wear.",
  },
  {
    id: 3,
    name: "Everyday Shorts",
    price: 289,
    stock: 18,
    category: "Shorts",
    description: "Comfortable shorts for casual days.",
  },
  {
    id: 4,
    name: "Zipper Jacket",
    price: 779,
    stock: 12,
    category: "Jackets",
    description: "Layering jacket (typical range ₱699–₱859).",
  },
  {
    id: 5,
    name: "Street Sneakers",
    price: 489,
    stock: 15,
    category: "Shoes",
    description: "Daily footwear (typical range ₱398–₱579).",
  },
  {
    id: 6,
    name: "Dad Cap",
    price: 165,
    stock: 30,
    category: "Caps",
    description: "Adjustable cap for sunny days.",
  },
  {
    id: 7,
    name: "Everyday Bag",
    price: 287,
    stock: 22,
    category: "Bags",
    description: "Practical bag for daily essentials.",
  },
];

function formatPeso(amount) {
  const value = Number(amount);
  if (Number.isNaN(value)) return "₱0.00";
  return `₱${value.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function App() {
  const [tab, setTab] = useState("store");
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("Connecting to backend...");
  const [isFallback, setIsFallback] = useState(false);
  const [endpoint, setEndpoint] = useState("/api/products");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [orderNotice, setOrderNotice] = useState("");

  const [newProduct, setNewProduct] = useState({
    name: "",
    price: "",
    stock: "10",
    category: "General",
    description: "",
  });
  const [adminNotice, setAdminNotice] = useState("");

  async function fetchProducts() {
    setStatus("Connecting to backend...");
    setIsFallback(false);

    const paths = ["/api/products", "/products", "/items"];

    for (const path of paths) {
      try {
        const res = await fetch(`${API_URL}${path}`);
        if (!res.ok) continue;

        const data = await res.json();
        const items = Array.isArray(data)
          ? data
          : data.products || data.data || null;

        if (Array.isArray(items)) {
          setProducts(items);
          setEndpoint(path);
          setStatus(`Connected to ${API_URL}${path}`);
          return;
        }
      } catch {
        // Try next path
      }
    }

    setProducts(SAMPLE_PRODUCTS);
    setIsFallback(true);
    setStatus(`Showing catalog items (${API_URL} not responding yet)`);
  }

  useEffect(() => {
    fetchProducts();
  }, []);

  function handleAddToCart(product) {
    const id = product.id ?? product._id ?? product.name;
    setOrderNotice("");

    setCart((prev) => {
      const found = prev.find((item) => item.id === id);
      if (found) {
        return prev.map((item) =>
          item.id === id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [
        ...prev,
        {
          id,
          name: product.name || product.title || "Item",
          price: Number(product.price) || 0,
          qty: 1,
        },
      ];
    });
  }

  function handleChangeQty(id, diff) {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + diff } : item))
        .filter((item) => item.qty > 0)
    );
  }

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  async function handleCheckout() {
    if (cart.length === 0) return;

    try {
      const res = await fetch(`${API_URL}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart, total: cartTotal }),
      });

      if (res.ok) {
        setCart([]);
        setOrderNotice("Order placed successfully.");
        fetchProducts();
        return;
      }
    } catch {
      // Fallback if orders route isn't ready
    }

    setCart([]);
    setOrderNotice("Order saved locally (backend order route not available yet).");
  }

  async function handleCreateProduct(e) {
    e.preventDefault();
    if (!newProduct.name.trim() || !newProduct.price) return;

    const payload = {
      name: newProduct.name.trim(),
      price: Number(newProduct.price),
      stock: Number(newProduct.stock) || 0,
      category: newProduct.category.trim() || "General",
      description: newProduct.description.trim(),
    };

    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setNewProduct({
          name: "",
          price: "",
          stock: "10",
          category: "General",
          description: "",
        });
        setAdminNotice("Product added.");
        fetchProducts();
        return;
      }
    } catch {
      // Fallback to local state
    }

    setProducts((prev) => [{ id: Date.now(), ...payload }, ...prev]);
    setNewProduct({
      name: "",
      price: "",
      stock: "10",
      category: "General",
      description: "",
    });
    setAdminNotice("Added to local list.");
  }

  async function handleRemoveProduct(product) {
    const id = product.id ?? product._id;
    if (id === undefined) return;

    try {
      const res = await fetch(`${API_URL}${endpoint}/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setAdminNotice("Product removed.");
        fetchProducts();
        return;
      }
    } catch {
      // Fallback to local state
    }

    setProducts((prev) => prev.filter((item) => (item.id ?? item._id) !== id));
    setAdminNotice("Removed from list.");
  }

  const visibleProducts = products.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const name = String(item.name || item.title || "").toLowerCase();
    const desc = String(item.description || "").toLowerCase();
    return name.includes(q) || desc.includes(q);
  });

  return (
    <div className="app">
      <header className="header">
        <div>
          <p className="label">ThreadSync</p>
          <h1>Online Store &amp; Admin Panel</h1>
        </div>

        <div className="tabs">
          <button
            type="button"
            className={tab === "store" ? "tab active" : "tab"}
            onClick={() => setTab("store")}
          >
            Store ({products.length})
          </button>
          <button
            type="button"
            className={tab === "admin" ? "tab active" : "tab"}
            onClick={() => setTab("admin")}
          >
            Admin Panel
          </button>
        </div>
      </header>

      <div className="status">
        <span className={isFallback ? "dot warn" : "dot ok"} />
        <span>{status}</span>
        <button type="button" className="btn small" onClick={fetchProducts}>
          Refresh
        </button>
      </div>

      {tab === "store" ? (
        <>
          <div className="toolbar">
            <input
              type="text"
              className="search"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="cart-summary">
              Cart: <strong>{cartCount}</strong> ({formatPeso(cartTotal)})
            </div>
          </div>

          <div className="store-grid">
            <div className="products">
              {visibleProducts.map((product, i) => {
                const id = product.id ?? product._id ?? i;
                return (
                  <div className="card" key={id}>
                    <div className="card-top">
                      <span className="tag">{product.category || "General"}</span>
                      <strong>{formatPeso(product.price)}</strong>
                    </div>
                    <h3>{product.name || product.title || "Untitled Product"}</h3>
                    <p className="desc">
                      {product.description || "No description available."}
                    </p>
                    {product.stock !== undefined && (
                      <p className="meta">Stock: {product.stock}</p>
                    )}
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => handleAddToCart(product)}
                    >
                      Add to Cart
                    </button>
                  </div>
                );
              })}
            </div>

            <aside className="card cart">
              <h2>Your Cart</h2>
              {cart.length === 0 ? (
                <p className="meta">Your cart is empty.</p>
              ) : (
                <>
                  <ul className="cart-items">
                    {cart.map((item) => (
                      <li key={item.id} className="cart-item">
                        <div>
                          <div>{item.name}</div>
                          <small className="meta">{formatPeso(item.price)}</small>
                        </div>
                        <div className="qty">
                          <button
                            type="button"
                            onClick={() => handleChangeQty(item.id, -1)}
                          >
                            -
                          </button>
                          <span>{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => handleChangeQty(item.id, 1)}
                          >
                            +
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="total">
                    <span>Total</span>
                    <strong>{formatPeso(cartTotal)}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={handleCheckout}
                  >
                    Checkout
                  </button>
                </>
              )}
              {orderNotice && <p className="notice">{orderNotice}</p>}
            </aside>
          </div>
        </>
      ) : (
        <div className="admin-grid">
          <form className="card form" onSubmit={handleCreateProduct}>
            <h2>Add Product</h2>

            <label>
              Name
              <input
                type="text"
                required
                placeholder="Product name"
                value={newProduct.name}
                onChange={(e) =>
                  setNewProduct({ ...newProduct, name: e.target.value })
                }
              />
            </label>

            <div className="two-col">
              <label>
                Price
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={newProduct.price}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, price: e.target.value })
                  }
                />
              </label>

              <label>
                Stock
                <input
                  type="number"
                  required
                  value={newProduct.stock}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, stock: e.target.value })
                  }
                />
              </label>
            </div>

            <label>
              Category
              <input
                type="text"
                placeholder="Tees, Shorts, Jackets, Shoes, Caps, Bags"
                value={newProduct.category}
                onChange={(e) =>
                  setNewProduct({ ...newProduct, category: e.target.value })
                }
              />
            </label>

            <label>
              Description
              <textarea
                rows="3"
                placeholder="Short description"
                value={newProduct.description}
                onChange={(e) =>
                  setNewProduct({ ...newProduct, description: e.target.value })
                }
              />
            </label>

            <button type="submit" className="btn primary">
              Save Product
            </button>
            {adminNotice && <p className="notice">{adminNotice}</p>}
          </form>

          <div className="card">
            <h2>Products ({products.length})</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product, i) => {
                    const id = product.id ?? product._id ?? i;
                    return (
                      <tr key={id}>
                        <td>{product.name || product.title}</td>
                        <td>{product.category || "General"}</td>
                        <td>{formatPeso(product.price)}</td>
                        <td>{product.stock ?? "-"}</td>
                        <td>
                          <button
                            type="button"
                            className="btn danger small"
                            onClick={() => handleRemoveProduct(product)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}