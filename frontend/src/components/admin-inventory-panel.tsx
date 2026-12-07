import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, PackagePlus, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { ethnicCategories, jewelleryCategories } from "@/lib/catalog";
import { discountPercent, formatINR } from "@/lib/pricing";
import { productImage, useProducts, type Product, type Section } from "@/lib/shop";
import { cn } from "@/lib/utils";

const emptyForm = { name: "", description: "", price: "", mrp: "", stock: "10" };

function ProductInventoryForm() {
  const qc = useQueryClient();
  const [section, setSection] = useState<Section>("jewellery");
  const cats = section === "jewellery" ? jewelleryCategories : ethnicCategories;
  const [category, setCategory] = useState(cats[0]!.name);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const price = Number(form.price);
    const mrp = form.mrp ? Number(form.mrp) : null;
    const stock = form.stock === "" ? 0 : Number(form.stock);
    if (!form.name.trim() || !(price > 0)) { toast.error("Enter a product name and discounted price"); return; }
    if (mrp !== null && mrp < price) { toast.error("MRP must be greater than or equal to discounted price"); return; }
    if (!Number.isInteger(stock) || stock < 0) { toast.error("Inventory must be a non-negative whole number"); return; }

    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("name", form.name.trim());
      fd.append("description", form.description.trim());
      fd.append("section", section);
      fd.append("category", category);
      fd.append("price", String(price));
      fd.append("mrp", mrp ? String(mrp) : "");
      fd.append("stock", String(stock));
      if (file) fd.append("image", file);
      await api("/products", { method: "POST", form: fd });
      toast.success("Product added to inventory");
      setForm(emptyForm);
      setFile(null);
      qc.invalidateQueries({ queryKey: ["products"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add product");
    } finally {
      setBusy(false);
    }
  }

  const select = "mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
  const previewOff = discountPercent(Number(form.price) || 0, form.mrp ? Number(form.mrp) : null);

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-gold/50 bg-card p-6 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <PackagePlus className="size-5 text-gold" /> Add New Inventory Item
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Add new jewellery or ethnic wear with discounted selling price, MRP, and opening stock count.
        </p>
      </div>

      <div>
        <Label>Section</Label>
        <select
          className={select}
          value={section}
          onChange={(e) => {
            const s = e.target.value as Section;
            setSection(s);
            setCategory((s === "jewellery" ? jewelleryCategories : ethnicCategories)[0]!.name);
          }}
        >
          <option value="jewellery">Jewellery</option>
          <option value="ethnic-wear">Ethnic Wear</option>
        </select>
      </div>

      <div>
        <Label>Category</Label>
        <select className={select} value={category} onChange={(e) => setCategory(e.target.value)}>
          {cats.map((c) => (
            <option key={c.name}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-2">
        <Label>Product Name</Label>
        <Input
          className="mt-1.5"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="e.g. Polki Bridal Choker Set"
        />
      </div>

      <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
        <div>
          <Label>Discounted Price (₹)</Label>
          <Input
            className="mt-1.5"
            type="number"
            min={1}
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />
        </div>
        <div>
          <Label>
            MRP (₹, optional)
            {previewOff > 0 && <span className="ml-2 text-xs text-primary">({previewOff}% off)</span>}
          </Label>
          <Input
            className="mt-1.5"
            type="number"
            min={1}
            value={form.mrp}
            onChange={(e) => setForm({ ...form, mrp: e.target.value })}
          />
        </div>
        <div>
          <Label>Opening Stock (Qty)</Label>
          <Input
            className="mt-1.5"
            type="number"
            min={0}
            value={form.stock}
            onChange={(e) => setForm({ ...form, stock: e.target.value })}
          />
        </div>
      </div>

      <div className="sm:col-span-2">
        <Label>Description</Label>
        <Textarea
          className="mt-1.5"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </div>

      <div className="sm:col-span-2">
        <Label>Product Photo</Label>
        <Input className="mt-1.5" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>

      <Button type="submit" variant="royal" disabled={busy} className="rounded-full sm:col-span-2">
        {busy && <Loader2 className="animate-spin" />} Add to Inventory
      </Button>
    </form>
  );
}

function ProductInventoryRow({ product }: { product: Product }) {
  const qc = useQueryClient();
  const [name, setName] = useState(product.name);
  const [price, setPrice] = useState(String(product.price));
  const [mrp, setMrp] = useState(product.mrp != null ? String(product.mrp) : "");
  const [stock, setStock] = useState(String(product.stock ?? (product.inStock ? 10 : 0)));
  const [addQty, setAddQty] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(product.name);
    setPrice(String(product.price));
    setMrp(product.mrp != null ? String(product.mrp) : "");
    setStock(String(product.stock ?? (product.inStock ? 10 : 0)));
  }, [product]);

  const parsedPrice = Number(price);
  const parsedMrp = mrp.trim() ? Number(mrp) : null;
  const parsedStock = Number(stock);
  const off = discountPercent(parsedPrice || 0, parsedMrp);
  const currentStock = product.stock ?? (product.inStock ? 10 : 0);

  const dirty =
    name.trim() !== product.name ||
    parsedPrice !== product.price ||
    parsedMrp !== (product.mrp ?? null) ||
    parsedStock !== currentStock;

  async function saveChanges() {
    if (!name.trim()) { toast.error("Product name cannot be empty"); return; }
    if (!(parsedPrice > 0)) { toast.error("Discounted price must be at least ₹1"); return; }
    if (parsedMrp !== null && parsedMrp < parsedPrice) {
      toast.error("MRP must be greater than or equal to discounted price");
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      toast.error("Stock must be 0 or more");
      return;
    }

    setSaving(true);
    try {
      await api(`/products/${product.id}`, {
        method: "PATCH",
        body: {
          name: name.trim(),
          price: parsedPrice,
          mrp: parsedMrp,
          stock: parsedStock,
        },
      });
      qc.invalidateQueries({ queryKey: ["products"] });
      toast.success("Inventory & pricing updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update product");
    } finally {
      setSaving(false);
    }
  }

  async function quickAddStock(delta: number) {
    if (!Number.isInteger(delta) || delta === 0) return;
    setSaving(true);
    try {
      await api(`/products/${product.id}`, {
        method: "PATCH",
        body: { addStock: delta },
      });
      qc.invalidateQueries({ queryKey: ["products"] });
      toast.success(delta > 0 ? `Added +${delta} to stock` : `Adjusted stock by ${delta}`);
      setAddQty("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update stock");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete "${product.name}"?`)) return;
    try {
      await api(`/products/${product.id}`, { method: "DELETE" });
      qc.invalidateQueries({ queryKey: ["products"] });
      toast.success("Product deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete product");
    }
  }

  return (
    <li className="rounded-xl border border-border bg-background/70 p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <img src={productImage(product)} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0 flex-1 space-y-1">
            <Input
              aria-label="Product name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-8 bg-card font-medium"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{product.section === "jewellery" ? "Jewellery" : "Ethnic Wear"}</span>
              <span>·</span>
              <span>{product.category}</span>
              <span>·</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-medium",
                  !product.inStock || currentStock === 0
                    ? "bg-destructive/15 text-destructive"
                    : currentStock <= 5
                      ? "bg-amber-500/15 text-amber-700"
                      : "bg-emerald-600/15 text-emerald-700",
                )}
              >
                {!product.inStock || currentStock === 0
                  ? "Out of stock"
                  : currentStock <= 5
                    ? `Low stock (${currentStock})`
                    : `In stock (${currentStock})`}
              </span>
              {off > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                  {off}% off
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[460px]">
          <div>
            <Label className="text-[11px] text-muted-foreground">Discounted Price (₹)</Label>
            <Input
              type="number"
              min={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1 h-9 bg-card text-sm"
            />
          </div>
          <div>
            <Label className="text-[11px] text-muted-foreground">MRP (₹)</Label>
            <Input
              type="number"
              min={1}
              placeholder="None"
              value={mrp}
              onChange={(e) => setMrp(e.target.value)}
              className="mt-1 h-9 bg-card text-sm"
            />
          </div>
          <div>
            <Label className="text-[11px] text-muted-foreground">Inventory Qty</Label>
            <Input
              type="number"
              min={0}
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="mt-1 h-9 bg-card text-sm"
            />
          </div>
          <div>
            <Label className="text-[11px] text-muted-foreground">Add Stock (+)</Label>
            <div className="mt-1 flex gap-1">
              <Input
                type="number"
                min={1}
                placeholder="+5"
                value={addQty}
                onChange={(e) => setAddQty(e.target.value)}
                className="h-9 bg-card px-2 text-sm"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                title="Add entered quantity to stock"
                disabled={saving || !(Number(addQty) > 0)}
                onClick={() => quickAddStock(Number(addQty))}
                className="h-9 px-2"
              >
                <Plus className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() => quickAddStock(5)}
            className="h-9 text-xs"
          >
            +5 Stock
          </Button>
          <Button
            type="button"
            size="sm"
            variant={dirty ? "royal" : "outline"}
            disabled={saving || !dirty}
            onClick={saveChanges}
            className="h-9"
          >
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
            Save
          </Button>
          <Button type="button" size="icon" variant="ghost" aria-label="Delete" onClick={remove} className="h-9 w-9">
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Live storefront price: <strong className="text-primary">{formatINR(product.price)}</strong>
          {product.mrp && product.mrp > product.price ? (
            <> (MRP {formatINR(product.mrp)})</>
          ) : null}
        </span>
      </div>
    </li>
  );
}

export function AdminInventoryPanel() {
  const { data = [] } = useProducts();
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [sectionFilter, setSectionFilter] = useState<"all" | Section>("all");

  const filtered = data.filter((p) => {
    const qty = p.stock ?? (p.inStock ? 10 : 0);
    if (sectionFilter !== "all" && p.section !== sectionFilter) return false;
    if (stockFilter === "out" && p.inStock && qty > 0) return false;
    if (stockFilter === "low" && (qty === 0 || qty > 5)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    }
    return true;
  });

  const totalUnits = data.reduce((s, p) => s + (p.stock ?? (p.inStock ? 10 : 0)), 0);
  const outCount = data.filter((p) => !p.inStock || (p.stock ?? 0) === 0).length;
  const lowCount = data.filter((p) => {
    const qty = p.stock ?? (p.inStock ? 10 : 0);
    return qty > 0 && qty <= 5;
  }).length;

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-gold/40 bg-card p-4">
          <p className="text-xs text-muted-foreground">Total Products</p>
          <p className="mt-1 font-display text-3xl font-semibold text-primary">{data.length}</p>
        </div>
        <div className="rounded-xl border border-gold/40 bg-card p-4">
          <p className="text-xs text-muted-foreground">Total Inventory Units</p>
          <p className="mt-1 font-display text-3xl font-semibold text-primary">{totalUnits}</p>
        </div>
        <div className="rounded-xl border border-gold/40 bg-card p-4">
          <p className="text-xs text-muted-foreground">Low Stock (≤ 5)</p>
          <p className="mt-1 font-display text-3xl font-semibold text-amber-700">{lowCount}</p>
        </div>
        <div className="rounded-xl border border-gold/40 bg-card p-4">
          <p className="text-xs text-muted-foreground">Out of Stock</p>
          <p className="mt-1 font-display text-3xl font-semibold text-destructive">{outCount}</p>
        </div>
      </div>

      <ProductInventoryForm />

      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold">Manage Pricing & Inventory ({filtered.length})</h2>
            <p className="text-xs text-muted-foreground">
              Edit discounted price, MRP, or inventory count directly and click Save, or use +5 Stock / + to add inventory.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="h-9 w-48 pl-8 text-sm"
              />
            </div>
            <select
              aria-label="Filter by section"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value as "all" | Section)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">All sections</option>
              <option value="jewellery">Jewellery</option>
              <option value="ethnic-wear">Ethnic Wear</option>
            </select>
            <select
              aria-label="Filter by stock status"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as "all" | "low" | "out")}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">All stock</option>
              <option value="low">Low stock (≤ 5)</option>
              <option value="out">Out of stock</option>
            </select>
          </div>
        </div>

        <ul className="mt-5 space-y-3">
          {filtered.map((p) => (
            <ProductInventoryRow key={p.id} product={p} />
          ))}
          {filtered.length === 0 && (
            <li className="py-8 text-center text-sm text-muted-foreground">No matching products found.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
