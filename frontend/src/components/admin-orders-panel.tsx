import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, CalendarDays, Clock, CreditCard, Search, Smartphone, Banknote } from "lucide-react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";

const PAYMENT_LABELS: Record<Order["paymentMethod"], string> = {
  upi: "UPI",
  online: "Card / Netbanking",
  cod: "Cash on Delivery",
};

function localDayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function localMonthKey(iso: string): string {
  return localDayKey(iso).slice(0, 7);
}

function todayKey(): string {
  return localDayKey(new Date().toISOString());
}

function currentMonthKey(): string {
  return todayKey().slice(0, 7);
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDayLabel(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

type PeriodSummary = {
  key: string;
  label: string;
  count: number;
  revenue: number;
  upiCount: number;
  onlineCount: number;
  codCount: number;
};

function buildPeriodSummaries(orders: Order[], getKey: (iso: string) => string, getLabel: (k: string) => string): PeriodSummary[] {
  const map = new Map<string, PeriodSummary>();
  for (const o of orders) {
    const key = getKey(o.createdAt);
    let entry = map.get(key);
    if (!entry) {
      entry = { key, label: getLabel(key), count: 0, revenue: 0, upiCount: 0, onlineCount: 0, codCount: 0 };
      map.set(key, entry);
    }
    entry.count += 1;
    if (o.status !== "cancelled") entry.revenue += o.total;
    if (o.paymentMethod === "upi") entry.upiCount += 1;
    else if (o.paymentMethod === "online") entry.onlineCount += 1;
    else entry.codCount += 1;
  }
  return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
}

function PaymentIcon({ method }: { method: Order["paymentMethod"] }) {
  if (method === "upi") return <Smartphone className="size-3.5" />;
  if (method === "online") return <CreditCard className="size-3.5" />;
  return <Banknote className="size-3.5" />;
}

export function AdminOrdersPanel() {
  const qc = useQueryClient();
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: () => api<Order[]>("/orders"),
  });

  const [viewMode, setViewMode] = useState<"all" | "daily" | "monthly">("all");
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [paymentFilter, setPaymentFilter] = useState<"all" | Order["paymentMethod"]>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const dailySummaries = useMemo(
    () => buildPeriodSummaries(orders, localDayKey, formatDayLabel),
    [orders],
  );
  const monthlySummaries = useMemo(
    () => buildPeriodSummaries(orders, localMonthKey, formatMonthLabel),
    [orders],
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (viewMode === "daily" && localDayKey(o.createdAt) !== selectedDay) return false;
      if (viewMode === "monthly" && localMonthKey(o.createdAt) !== selectedMonth) return false;
      if (paymentFilter !== "all" && o.paymentMethod !== paymentFilter) return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const userObj = typeof o.user === "object" && o.user ? o.user : null;
        const haystack = [
          o.id,
          o.fullName,
          o.phone,
          o.city,
          o.state,
          o.pincode,
          o.upiUtr ?? "",
          o.razorpayPaymentId ?? "",
          userObj?.email ?? "",
          userObj?.phone ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [orders, viewMode, selectedDay, selectedMonth, paymentFilter, statusFilter, search]);

  const stats = useMemo(() => {
    const active = filteredOrders.filter((o) => o.status !== "cancelled");
    const revenue = active.reduce((s, o) => s + o.total, 0);
    const byMethod = {
      upi: { count: 0, total: 0 },
      online: { count: 0, total: 0 },
      cod: { count: 0, total: 0 },
    };
    for (const o of filteredOrders) {
      byMethod[o.paymentMethod].count += 1;
      if (o.status !== "cancelled") byMethod[o.paymentMethod].total += o.total;
    }
    return { totalCount: filteredOrders.length, revenue, byMethod };
  }, [filteredOrders]);

  async function setStatus(id: string, status: string) {
    try {
      await api(`/orders/${id}/status`, { method: "PATCH", body: { status } });
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      toast.success("Order status updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update order");
    }
  }

  return (
    <div className="space-y-6">
      {/* Period switcher + Filters */}
      <div className="rounded-2xl border border-gold/40 bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "All Orders", null],
                ["daily", "Daily Orders", CalendarDays],
                ["monthly", "Monthly Orders", Calendar],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors",
                  viewMode === mode
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-gold/50 bg-background hover:border-primary",
                )}
              >
                {Icon && <Icon className="size-3.5" />}
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "daily" && (
              <Input
                type="date"
                aria-label="Select day"
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="h-9 w-40 bg-background text-xs"
              />
            )}
            {viewMode === "monthly" && (
              <Input
                type="month"
                aria-label="Select month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-9 w-40 bg-background text-xs"
              />
            )}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, ID, UTR..."
                className="h-9 w-56 bg-background pl-8 text-xs"
              />
            </div>
            <select
              aria-label="Filter by payment mode"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as "all" | Order["paymentMethod"])}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">All Payment Modes</option>
              <option value="upi">UPI</option>
              <option value="online">Card / Netbanking</option>
              <option value="cod">Cash on Delivery</option>
            </select>
            <select
              aria-label="Filter by order status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="paid">Paid</option>
              <option value="awaiting_payment">Awaiting Payment</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Summary KPI cards for active period */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs text-muted-foreground">
              {viewMode === "daily"
                ? formatDayLabel(selectedDay)
                : viewMode === "monthly"
                  ? formatMonthLabel(selectedMonth)
                  : "All-Time Orders"}
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-primary">{stats.totalCount} orders</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs text-muted-foreground">Net Revenue (excl. cancelled)</p>
            <p className="mt-1 font-display text-2xl font-semibold text-primary">{formatINR(stats.revenue)}</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs text-muted-foreground">UPI Orders</p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {stats.byMethod.upi.count} · {formatINR(stats.byMethod.upi.total)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs text-muted-foreground">Card / Netbanking</p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {stats.byMethod.online.count} · {formatINR(stats.byMethod.online.total)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs text-muted-foreground">Cash on Delivery</p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {stats.byMethod.cod.count} · {formatINR(stats.byMethod.cod.total)}
            </p>
          </div>
        </div>
      </div>

      {/* Day-by-Day or Month-by-Month Breakdown Tables */}
      {viewMode === "daily" && dailySummaries.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="font-display text-xl font-semibold">Every Day Orders Summary</h3>
          <p className="text-xs text-muted-foreground">Click any day to view all orders placed on that date.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Date</th>
                  <th className="py-2 pr-4 font-medium">Orders</th>
                  <th className="py-2 pr-4 font-medium">UPI / Online / COD</th>
                  <th className="py-2 text-right font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {dailySummaries.map((d) => (
                  <tr
                    key={d.key}
                    onClick={() => setSelectedDay(d.key)}
                    className={cn(
                      "cursor-pointer transition-colors hover:bg-accent/50",
                      selectedDay === d.key && "bg-gold/10 font-medium",
                    )}
                  >
                    <td className="py-2.5 pr-4">{d.label}</td>
                    <td className="py-2.5 pr-4">{d.count}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {d.upiCount} UPI · {d.onlineCount} Card · {d.codCount} COD
                    </td>
                    <td className="py-2.5 text-right font-semibold text-primary">{formatINR(d.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {viewMode === "monthly" && monthlySummaries.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="font-display text-xl font-semibold">Every Month Orders Summary</h3>
          <p className="text-xs text-muted-foreground">Click any month to inspect its orders.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Month</th>
                  <th className="py-2 pr-4 font-medium">Orders</th>
                  <th className="py-2 pr-4 font-medium">UPI / Online / COD</th>
                  <th className="py-2 text-right font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {monthlySummaries.map((m) => (
                  <tr
                    key={m.key}
                    onClick={() => setSelectedMonth(m.key)}
                    className={cn(
                      "cursor-pointer transition-colors hover:bg-accent/50",
                      selectedMonth === m.key && "bg-gold/10 font-medium",
                    )}
                  >
                    <td className="py-2.5 pr-4">{m.label}</td>
                    <td className="py-2.5 pr-4">{m.count}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {m.upiCount} UPI · {m.onlineCount} Card · {m.codCount} COD
                    </td>
                    <td className="py-2.5 text-right font-semibold text-primary">{formatINR(m.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Order History List */}
      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-2xl font-semibold">
          Order History ({filteredOrders.length})
        </h2>

        {isLoading ? (
          <p className="mt-4 text-sm text-muted-foreground">Loading orders...</p>
        ) : filteredOrders.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No orders found for this selection.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {filteredOrders.map((o) => {
              const account = typeof o.user === "object" && o.user ? o.user : null;
              return (
                <li key={o.id} className="rounded-xl border border-border bg-background/60 p-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          #{o.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-medium text-primary">
                          <Clock className="size-3" /> {formatDateTime(o.createdAt)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground">
                          <PaymentIcon method={o.paymentMethod} />
                          {PAYMENT_LABELS[o.paymentMethod]}
                        </span>
                        {o.upiUtr && (
                          <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                            UTR: {o.upiUtr}
                          </span>
                        )}
                        {o.razorpayPaymentId && (
                          <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                            Pay ID: {o.razorpayPaymentId}
                          </span>
                        )}
                      </div>

                      <p className="font-medium text-foreground">
                        {o.fullName} · <span className="text-muted-foreground">{o.phone}</span>
                        {account?.email && (
                          <span className="ml-2 text-xs text-muted-foreground">({account.email})</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Delivery: {o.addressLine}, {o.city}, {o.state} — {o.pincode}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-display text-xl font-semibold text-primary">
                        {formatINR(o.total)}
                      </span>
                      <select
                        aria-label="Order status"
                        className="h-8 rounded-md border border-input bg-card px-2 text-xs font-medium text-foreground"
                        value={o.status}
                        onChange={(e) => setStatus(o.id, e.target.value)}
                      >
                        {[...new Set([o.status, "confirmed", "paid", "shipped", "delivered", "cancelled"])].map((s) => (
                          <option
                            key={s}
                            value={s}
                            disabled={!["confirmed", "paid", "shipped", "delivered", "cancelled"].includes(s)}
                          >
                            {s.replace("_", " ")}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-border/60 pt-2.5">
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {o.items.map((item, idx) => (
                        <li key={idx} className="flex justify-between gap-2">
                          <span>
                            {item.name} × {item.quantity} ({formatINR(item.price)} each)
                          </span>
                          <span className="font-medium text-foreground">
                            {formatINR(item.price * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
