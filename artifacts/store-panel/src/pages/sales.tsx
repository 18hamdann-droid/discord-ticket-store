import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import {
  useListSales,
  useCompleteSale,
  useCancelSale,
  useCreateSale,
  useListProducts,
  useListDiscountCodes,
  getListSalesQueryKey,
  type ListSalesStatus,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Receipt, CheckCircle2, XCircle, Clock, Search, Plus, Pencil } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function Sales() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<ListSalesStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);

  const { data: sales, isLoading } = useListSales(statusFilter !== "all" ? { status: statusFilter } : undefined);
  const { data: products } = useListProducts();
  const { data: discountCodes } = useListDiscountCodes();

  const completeSale = useCompleteSale();
  const cancelSale = useCancelSale();
  const createSale = useCreateSale();

  // Manual sale form
  const [form, setForm] = useState({
    productId: "",
    discountCodeId: "",
    originalPrice: "",
    finalPrice: "",
    netProfit: "",
    status: "completed" as "pending" | "completed" | "cancelled",
    buyerUsername: "",
  });

  const formatSAR = (n: number) => new Intl.NumberFormat("en-SA", { style: "currency", currency: "SAR" }).format(n);

  const handleComplete = (id: number) => {
    completeSale.mutate({ id }, {
      onSuccess: () => { toast.success("Marked as completed"); queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() }); },
      onError: () => toast.error("Failed to update")
    });
  };

  const handleCancel = (id: number) => {
    cancelSale.mutate({ id }, {
      onSuccess: () => { toast.success("Sale cancelled"); queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() }); },
      onError: () => toast.error("Failed to cancel")
    });
  };

  // Auto-fill price when product is selected
  const handleProductChange = (pid: string) => {
    const product = products?.find((p) => String(p.id) === pid);
    if (product) {
      setForm((f) => ({
        ...f,
        productId: pid,
        originalPrice: String(product.price),
        finalPrice: String(product.price),
        netProfit: String(product.netProfit),
      }));
    } else {
      setForm((f) => ({ ...f, productId: pid }));
    }
  };

  // Auto-apply discount when code is selected
  const handleDiscountChange = (did: string) => {
    const dc = discountCodes?.find((d) => String(d.id) === did);
    const original = parseFloat(form.originalPrice) || 0;
    if (dc && original > 0) {
      const finalPrice = parseFloat((original * (1 - dc.discountPercent / 100)).toFixed(2));
      setForm((f) => ({ ...f, discountCodeId: did, finalPrice: String(finalPrice) }));
    } else {
      setForm((f) => ({ ...f, discountCodeId: did }));
    }
  };

  const handleAddSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.originalPrice || !form.finalPrice) { toast.error("Enter prices"); return; }

    createSale.mutate(
      {
        data: {
          productId: form.productId ? Number(form.productId) : null,
          discountCodeId: form.discountCodeId ? Number(form.discountCodeId) : null,
          originalPrice: Number(form.originalPrice),
          finalPrice: Number(form.finalPrice),
          netProfit: Number(form.netProfit) || 0,
          status: form.status,
          buyerUsername: form.buyerUsername || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success("Sale added successfully");
          queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() });
          setIsAddOpen(false);
          setForm({ productId: "", discountCodeId: "", originalPrice: "", finalPrice: "", netProfit: "", status: "completed", buyerUsername: "" });
        },
        onError: () => toast.error("Failed to add sale")
      }
    );
  };

  const filteredSales = sales?.filter((s) =>
    (s.productName?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
    (s.buyerUsername?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
    (s.discountCode?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
  );

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Sales Log</h1>
            <p className="text-muted-foreground mt-1">Track and manage all transactions</p>
          </div>
          <Button onClick={() => setIsAddOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" /> Add Sale Manually
          </Button>
        </div>

        <Card className="bg-card border-border">
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row gap-3 justify-between items-center mb-5">
              <div className="flex gap-2 w-full sm:w-auto flex-wrap">
                {(["all", "pending", "completed", "cancelled"] as const).map((s) => (
                  <Button key={s} variant={statusFilter === s ? "default" : "outline"} onClick={() => setStatusFilter(s)} className="capitalize flex-1 sm:flex-none text-xs sm:text-sm">
                    {s === "all" ? "All" : s === "pending" ? "Pending" : s === "completed" ? "Completed" : "Cancelled"}
                  </Button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                <input
                  type="text" placeholder="Search buyer, product, code..."
                  className="pl-9 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring placeholder:text-muted-foreground"
                  value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Buyer</th>
                    <th className="px-4 py-3">Discount</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading
                    ? [...Array(5)].map((_, i) => <tr key={i}><td colSpan={8} className="p-4"><Skeleton className="h-6 w-full" /></td></tr>)
                    : filteredSales && filteredSales.length > 0
                      ? filteredSales.map((sale) => (
                        <tr key={sale.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">#{sale.id.toString().padStart(4, "0")}</td>
                          <td className="px-4 py-3 text-muted-foreground text-xs">{format(new Date(sale.createdAt), "MMM d, yy HH:mm")}</td>
                          <td className="px-4 py-3 font-medium">{sale.productName || <span className="text-muted-foreground italic">Manual</span>}</td>
                          <td className="px-4 py-3 text-muted-foreground">{sale.buyerUsername || "—"}</td>
                          <td className="px-4 py-3">
                            {sale.discountCode
                              ? <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono bg-primary/10 text-primary border border-primary/20">{sale.discountCode} (-{sale.discountPercent}%)</span>
                              : <span className="text-muted-foreground text-xs">—</span>}
                          </td>
                          <td className="px-4 py-3">
                            <div>
                              <span className="font-medium">{formatSAR(sale.finalPrice)}</span>
                              {sale.originalPrice !== sale.finalPrice && <div className="text-xs text-muted-foreground line-through">{formatSAR(sale.originalPrice)}</div>}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {sale.status === "completed" && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"><CheckCircle2 className="w-3 h-3" /> Completed</span>}
                            {sale.status === "pending" && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-amber-500/10 text-amber-500 border border-amber-500/20"><Clock className="w-3 h-3" /> Pending</span>}
                            {sale.status === "cancelled" && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-destructive/10 text-destructive border border-destructive/20"><XCircle className="w-3 h-3" /> Cancelled</span>}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {sale.status === "pending" && (
                              <div className="flex justify-end gap-2">
                                <Button size="sm" variant="outline" className="h-7 text-xs border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10" onClick={() => handleComplete(sale.id)} disabled={completeSale.isPending}>
                                  <CheckCircle2 className="w-3 h-3 mr-1" /> Done
                                </Button>
                                <Button size="sm" variant="outline" className="h-7 text-xs border-destructive/30 text-destructive hover:bg-destructive/10" onClick={() => handleCancel(sale.id)} disabled={cancelSale.isPending}>
                                  <XCircle className="w-3 h-3 mr-1" /> Cancel
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                      : <tr><td colSpan={8} className="px-4 py-16 text-center text-muted-foreground"><Receipt className="w-10 h-10 mx-auto mb-3 opacity-40" /><p>No sales found.</p></td></tr>
                  }
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Manual add sale dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Pencil className="w-4 h-4" /> Add Sale Manually</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddSale} className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Product</Label>
                <Select value={form.productId} onValueChange={handleProductChange}>
                  <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No product</SelectItem>
                    {products?.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Discount Code</Label>
                <Select value={form.discountCodeId} onValueChange={handleDiscountChange}>
                  <SelectTrigger><SelectValue placeholder="No discount" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No code</SelectItem>
                    {discountCodes?.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.code} — {d.affiliateName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Original Price (SAR)</Label>
                <Input type="number" step="0.01" min="0" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })} placeholder="0.00" required />
              </div>
              <div className="space-y-2">
                <Label>Final Price (SAR)</Label>
                <Input type="number" step="0.01" min="0" value={form.finalPrice} onChange={(e) => setForm({ ...form, finalPrice: e.target.value })} placeholder="0.00" required />
              </div>
              <div className="space-y-2">
                <Label>Net Profit (SAR)</Label>
                <Input type="number" step="0.01" min="0" value={form.netProfit} onChange={(e) => setForm({ ...form, netProfit: e.target.value })} placeholder="0.00" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as typeof form.status })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Buyer Name (optional)</Label>
                <Input value={form.buyerUsername} onChange={(e) => setForm({ ...form, buyerUsername: e.target.value })} placeholder="e.g., customer123" />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createSale.isPending}>Add Sale</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
