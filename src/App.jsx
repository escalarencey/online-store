import { useEffect, useState } from "react";
import "./App.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://threadsync-api-clpw.onrender.com"
).replace(/\/+$/, "");

const FALLBACK_PRODUCTS = [
  {
    id: "demo-1",
    name: "ThreadSync Classic Tee",
    price: 599,
    stock: 25,
    category: "Apparel",
    description: "Breathable cotton everyday shirt (demo preview).",
  },
  {
    id: "demo-2",
    name: "Minimalist Canvas Tote",
    price: 450,
    stock: 18,
    category: "Accessories",
    description: "Durable daily tote bag for campus and errands (demo preview).",
  },
  {
    id: "demo-3",
    name: "Pastel Desk Mug",
    price: 320,
    stock: 30,
    category: "Lifestyle",
    description: "Ceramic mug for study sessions and coffee breaks (demo preview).",
  },
];

function formatPrice(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return "₱0.00";
  return `₱${num.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState("store"); // "store" | "admin"
  const [products, setProducts] = useState([]);
  const [statusText, setStatusText] = useState("Kumokonekta sa backend...");
  const [usingDemoData, setUsingDemoData] = useState(false);
  const [activeEndpoint, setActiveEndpoint] = useState("/api/products");
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [checkoutMsg, setCheckoutMsg] = useState("");

  // Admin form state
  const [form, setForm] = useState({
    name: "",
    price: "",
    stock: "10",
    category: "General",
    description: "",
  });
  const [adminMsg, setAdminMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadProducts() {
    setStatusText("Kumokonekta sa backend...");
    setUsingDemoData(false);

    const endpoints = ["/api/products", "/products", "/items"];
    let loaded = false;

    for (const path of endpoints) {
      try {
        const res = await fetch(`${API_BASE_URL}${path}`);
        if (!res.ok) continue;

        const data = await res.json();
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.products)
            ? data.products
            : Array.isArray(data?.data)
              ? data.data
              : null;

        if (list) {
          setProducts(list);
          setActiveEndpoint(path);
          setStatusText(
            `Live API (${list.length} items) mula sa ${API_BASE_URL}${path}`
          );
          loaded = true;
          break;
        }
      } catch {
        // Subukan ang susunod na endpoint
      }
    }

    if (!loaded) {
      setProducts(FALLBACK_PRODUCTS);
      setUsingDemoData(true);
      setStatusText(
        `Naka-demo preview muna (hindi pa maabot ang /api/products sa ${API_BASE_URL})`
      );
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  function addToCart(product) {
    const id = product.id ?? product._id ?? product.name;
    setCheckoutMsg("");
    setCart((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (existing) {
        return prev.map((item) =>
          item.id === id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [
        ...prev,
        {
          id,
          name: product.name || product.title || "Unnamed Item",
          price: Number(product.price) || 0,
          qty: 1,
        },
      ];
    });
  }

  function updateQty(id, delta) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  async function handleCheckout() {
    if (cart.length === 0) return;
    setCheckoutMsg("Pinoproseso ang order...");

    const payload = {
      items: cart,
      total: totalAmount,
      source: "online-store",
    };

    try {
      const res = await fetch(`${API_BASE_URL}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setCart([]);
        setCheckoutMsg("Matagumpay na na-submit ang order sa backend!");
        loadProducts();
        return;
      }
    } catch {
      // Fallback kapag wala pang /api/orders endpoint
    }

    setCart([]);
    setCheckoutMsg(
      "Order recorded locally (i-check kung naka-enable ang POST /api/orders sa backend)."
    );
  }

  async function handleAddProduct(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.price) return;

    setSubmitting(true);
    setAdminMsg("");

    const newItem = {
      name: form.name.trim(),
      price: Number(form.price),
      stock: Number(form.stock) || 0,
      category: form.category.trim() || "General",
      description: form.description.trim(),
    };

    try {
      const res = await fetch(`${API_BASE_URL}${activeEndpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newItem),
      });

      if (res.ok) {
        setForm({
          name: "",
          price: "",
          stock: "10",
          category: "General",
          description: "",
        });
        setAdminMsg("Naidagdag na ang produkto sa database!");
        await loadProducts();
        setSubmitting(false);
        return;
      }
    } catch {
      // Local preview fallback
    }

    setProducts((prev) => [
      { id: `local-${Date.now()}`, ...newItem },
      ...prev,
    ]);
    setForm({
      name: "",
      price: "",
      stock: "10",
      category: "General",
      description: "",
    });
    setAdminMsg(
      "Naidagdag sa local list (hindi pa sumagot ang POST endpoint ng backend)."
    );
    setSubmitting(false);
  }

  async function handleDeleteProduct(product) {
    const id = product.id ?? product._id;
    if (!id) return;

    try {
      const res = await fetch(`${API_BASE_URL}${activeEndpoint}/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setAdminMsg("Nabura na ang produkto.");
        await loadProducts();
        return;
      }
    } catch {
      // Local fallback
    }

    setProducts((prev) => prev.filter((item) => (item.id ?? item._id) !== id));
    setAdminMsg("Tinanggal sa current view.");
  }

  const filteredProducts = products.filter((item) => {
    const name = String(item.name || item.title || "").toLowerCase();
    const desc = String(item.description || "").toLowerCase();
    const q = search.trim().toLowerCase();
    return !q || name.includes(q) || desc.includes(q);
  });

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">THREADSYNC HYBRID CLOUD</p>
          <h1>Online Store &amp; Admin Panel</h1>
        </div>

        <nav className="nav-tabs">
          <button
            type="button"
            className={`tab-btn ${activeTab === "store" ? "active" : ""}`}
            onClick={() => setActiveTab("store")}
          >
            Online Store ({products.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "admin" ? "active" : ""}`}
            onClick={() => setActiveTab("admin")}
          >
            Admin Panel
          </button>
        </nav>
      </header>

      <section className="status-bar">
        <span className={`dot ${usingDemoData ? "dot-warn" : "dot-ok"}`} />
        <p>{statusText}</p>
        <button type="button" className="btn-secondary" onClick={loadProducts}>
          Refresh API
        </button>
      </section>

      {activeTab === "store" ? (
        <>
          <section className="controls">
            <input
              type="search"
              className="search-input"
              placeholder="Maghanap ng produkto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="cart-pill">
              Cart: <strong>{totalItems}</strong> ({formatPrice(totalAmount)})
            </div>
          </section>

          <main className="layout">
            <div className="grid">
              {filteredProducts.map((product, idx) => {
                const id = product.id ?? product._id ?? `${product.name}-${idx}`;
                const title = product.name || product.title || "Product";
                return (
                  <article className="card" key={id}>
                    <div className="card-top">
                      <span className="badge">{product.category || "Store"}</span>
                      <span className="price">{formatPrice(product.price)}</span>
                    </div>
                    <h2>{title}</h2>
                    <p className="desc">
                      {product.description || "Available item from store catalog."}
                    </p>
                    {product.stock !== undefined && (
                      <p className="muted">Stock: {product.stock}</p>
                    )}
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => addToCart(product)}
                    >
                      Add to Cart
                    </button>
                  </article>
                );
              })}
            </div>

            <aside className="cart-panel">
              <h2>Shopping Cart</h2>
              {cart.length === 0 ? (
                <p className="empty">Walang laman pa ang cart mo.</p>
              ) : (
                <>
                  <ul className="cart-list">
                    {cart.map((item) => (
                      <li key={item.id} className="cart-row">
                        <div>
                          <strong>{item.name}</strong>
                          <div className="muted">
                            {formatPrice(item.price)} each
                          </div>
                        </div>
                        <div className="qty-controls">
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, -1)}
                          >
                            -
                          </button>
                          <span>{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, 1)}
                          >
                            +
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="cart-footer">
                    <span>Total</span>
                    <strong>{formatPrice(totalAmount)}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn-primary checkout-btn"
                    onClick={handleCheckout}
                  >
                    Place Order
                  </button>
                </>
              )}
              {checkoutMsg && <p className="info-msg">{checkoutMsg}</p>}
            </aside>
          </main>
        </>
      ) : (
        <main className="admin-layout">
          <section className="card">
            <h2>Add New Product</h2>
            <form className="admin-form" onSubmit={handleAddProduct}>
              <label>
                Product Name
                <input
                  type="text"
                  required
                  placeholder="Hal. ThreadSync Hoodie"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>

              <div className="form-row">
                <label>
                  Price (₱)
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="750"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                  />
                </label>
                <label>
                  Stock
                  <input
                    type="number"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                </label>
              </div>

              <label>
                Category
                <input
                  type="text"
                  placeholder="Apparel / Accessories"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                />
              </label>

              <label>
                Description
                <textarea
                  rows="3"
                  placeholder="Maikling deskripsyon ng produkto..."
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </label>

              <button
                type="submit"
                className="btn-primary"
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Add Product"}
              </button>
            </form>
            {adminMsg && <p className="info-msg">{adminMsg}</p>}
          </section>

          <section className="card">
            <h2>Manage Products ({products.length})</h2>
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p, idx) => {
                    const id = p.id ?? p._id ?? idx;
                    return (
                      <tr key={id}>
                        <td>{p.name || p.title}</td>
                        <td>{p.category || "General"}</td>
                        <td>{formatPrice(p.price)}</td>
                        <td>{p.stock ?? "-"}</td>
                        <td>
                          <button
                            type="button"
                            className="btn-danger"
                            onClick={() => handleDeleteProduct(p)}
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
          </section>
        </main>
      )}
    </div>
  );
}