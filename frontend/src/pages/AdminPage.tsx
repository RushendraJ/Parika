import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ClipboardList, Film, Package } from "lucide-react";

import { AdminInventoryPanel } from "@/components/admin-inventory-panel";
import { AdminOrdersPanel } from "@/components/admin-orders-panel";
import { AdminReelsPanel } from "@/components/admin-reels-panel";
import { useAuth } from "@/context/AuthContext";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { cn } from "@/lib/utils";

type Tab = "inventory" | "orders" | "reels";

export default function AdminPage() {
  useDocumentTitle("Shop admin — Parika");
  const { isAdmin, loading } = useAuth();
  const { hash } = useLocation();
  const [tab, setTab] = useState<Tab>(() => (hash === "#reels" ? "reels" : hash === "#orders" ? "orders" : "inventory"));

  useEffect(() => {
    if (hash === "#reels") setTab("reels");
    else if (hash === "#orders") setTab("orders");
  }, [hash]);

  if (loading) return null;
  if (!isAdmin) return <p className="py-20 text-center text-muted-foreground">This page is for the shop owner only.</p>;

  return (
    <section className="mx-auto max-w-6xl space-y-8 px-4 py-12">
      <div className="text-center">
        <p className="font-script text-3xl text-gold">Shop Management</p>
        <h1 className="font-display text-5xl font-semibold text-primary">Shop Admin</h1>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {(
          [
            ["inventory", "Inventory & Pricing", Package],
            ["orders", "Orders & Sales History", ClipboardList],
            ["reels", "Video Reels", Film],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition-all",
              tab === key
                ? "border-primary bg-primary text-primary-foreground shadow-royal"
                : "border-gold/50 bg-card text-foreground hover:border-primary",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "inventory" && <AdminInventoryPanel />}
      {tab === "orders" && <AdminOrdersPanel />}
      {tab === "reels" && <AdminReelsPanel />}
    </section>
  );
}
