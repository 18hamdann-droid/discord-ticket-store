import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { 
  useListDiscountCodes,
  useCreateDiscountCode,
  useUpdateDiscountCode,
  useDeleteDiscountCode,
  getListDiscountCodesQueryKey,
  type DiscountCode
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Ticket, Plus, Pencil, Trash2, Users, Percent, TrendingUp, Copy, Wallet } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type FormData = {
  code: string;
  discountPercent: string;
  commissionPercent: string;
  affiliateName: string;
};

export default function Discounts() {
  const queryClient = useQueryClient();
  const { data: discountCodes, isLoading } = useListDiscountCodes();

  const createDiscount = useCreateDiscountCode();
  const updateDiscount = useUpdateDiscountCode();
  const deleteDiscount = useDeleteDiscountCode();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDiscount, setEditingDiscount] = useState<DiscountCode | null>(null);
  const [formData, setFormData] = useState<FormData>({ code: "", discountPercent: "10", commissionPercent: "5", affiliateName: "" });
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const formatSAR = (n: number) => new Intl.NumberFormat("en-SA", { style: "currency", currency: "SAR" }).format(n);

  const handleOpenCreate = () => {
    setEditingDiscount(null);
    setFormData({ code: "", discountPercent: "10", commissionPercent: "5", affiliateName: "" });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (d: DiscountCode) => {
    setEditingDiscount(d);
    setFormData({
      code: d.code,
      discountPercent: String(d.discountPercent),
      commissionPercent: String(d.commissionPercent ?? 5),
      affiliateName: d.affiliateName,
    });
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      code: formData.code.toUpperCase(),
      discountPercent: Number(formData.discountPercent),
      commissionPercent: Number(formData.commissionPercent),
      affiliateName: formData.affiliateName,
    };

    if (editingDiscount) {
      updateDiscount.mutate(
        { id: editingDiscount.id, data: payload },
        {
          onSuccess: () => { toast.success("تم تحديث كود الخصم"); queryClient.invalidateQueries({ queryKey: getListDiscountCodesQueryKey() }); setIsFormOpen(false); },
          onError: () => toast.error("فشل تحديث كود الخصم")
        }
      );
    } else {
      createDiscount.mutate(
        { data: payload },
        {
          onSuccess: () => { toast.success("تم إنشاء كود الخصم"); queryClient.invalidateQueries({ queryKey: getListDiscountCodesQueryKey() }); setIsFormOpen(false); },
          onError: () => toast.error("فشل إنشاء كود الخصم — الكود مستخدم ربما")
        }
      );
    }
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deleteDiscount.mutate(
      { id: deleteId },
      {
        onSuccess: () => { toast.success("تم حذف الكود"); queryClient.invalidateQueries({ queryKey: getListDiscountCodesQueryKey() }); setDeleteId(null); },
        onError: () => { toast.error("فشل الحذف"); setDeleteId(null); }
      }
    );
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Affiliates & Discount Codes</h1>
            <p className="text-muted-foreground mt-1">Manage affiliate codes, discount %, and commission %</p>
          </div>
          <Button onClick={handleOpenCreate} className="gap-2">
            <Plus className="w-4 h-4" /> Add Affiliate
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {isLoading ? (
            [...Array(3)].map((_, i) => <Skeleton key={i} className="h-72 w-full" />)
          ) : discountCodes && discountCodes.length > 0 ? (
            discountCodes.map((code) => (
              <Card key={code.id} className="bg-card border-border hover:border-primary/40 transition-all overflow-hidden flex flex-col group">
                <CardContent className="p-0 flex-1 flex flex-col">
                  <div className="p-5 flex-1 space-y-4">
                    {/* Header */}
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-mono font-bold text-xl text-primary tracking-wider bg-primary/10 px-3 py-1 rounded-md border border-primary/20 inline-block">
                          {code.code}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{code.affiliateName}</p>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => handleOpenEdit(code)}><Pencil className="w-4 h-4" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => setDeleteId(code.id)}><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </div>

                    {/* Wallet */}
                    <div className="flex items-center justify-between bg-muted/30 rounded-lg p-2.5">
                      <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
                        <Wallet className="w-3.5 h-3.5" /> Wallet #
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs text-foreground">{code.walletNumber}</span>
                        <button onClick={() => { navigator.clipboard.writeText(code.walletNumber); toast.success("Copied!"); }}>
                          <Copy className="w-3.5 h-3.5 text-muted-foreground hover:text-primary" />
                        </button>
                      </div>
                    </div>

                    {/* Percentages */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-3 text-center">
                        <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                          <Percent className="w-3 h-3" /> Customer Discount
                        </div>
                        <span className="font-bold text-lg text-emerald-500">{code.discountPercent}%</span>
                      </div>
                      <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-3 text-center">
                        <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                          <TrendingUp className="w-3 h-3" /> Commission
                        </div>
                        <span className="font-bold text-lg text-blue-400">{code.commissionPercent ?? 0}%</span>
                      </div>
                    </div>

                    {/* Sales */}
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Users className="w-4 h-4" /> Total Sales
                      </div>
                      <span className="font-medium">{code.totalSales ?? 0}</span>
                    </div>
                  </div>

                  <div className="bg-muted/30 px-5 py-3 border-t border-border flex justify-between items-center">
                    <div className="text-xs text-muted-foreground">Affiliate Earnings</div>
                    <div className="font-bold text-primary">{formatSAR(code.totalProfit ?? 0)}</div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="col-span-full text-center py-16 bg-card border border-border rounded-xl">
              <Ticket className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium">No affiliates yet</h3>
              <p className="text-muted-foreground mt-1 mb-4">Add your first affiliate code</p>
              <Button onClick={handleOpenCreate}><Plus className="w-4 h-4 mr-2" /> Add Affiliate</Button>
            </div>
          )}
        </div>
      </div>

      {/* Form dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{editingDiscount ? "Edit Affiliate" : "Add Affiliate"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Affiliate Name</Label>
              <Input value={formData.affiliateName} onChange={(e) => setFormData({ ...formData, affiliateName: e.target.value })} placeholder="e.g., سعد الغامدي" required />
            </div>
            <div className="space-y-2">
              <Label>Code (2-4 chars)</Label>
              <Input value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) })} placeholder="e.g., SAAD" maxLength={4} minLength={2} className="font-mono uppercase tracking-widest text-center text-lg" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Customer Discount %</Label>
                <Input type="number" min="1" max="100" value={formData.discountPercent} onChange={(e) => setFormData({ ...formData, discountPercent: e.target.value })} placeholder="10" required />
                <p className="text-xs text-muted-foreground">Discount given to buyers</p>
              </div>
              <div className="space-y-2">
                <Label>Commission %</Label>
                <Input type="number" min="0" max="100" value={formData.commissionPercent} onChange={(e) => setFormData({ ...formData, commissionPercent: e.target.value })} placeholder="5" required />
                <p className="text-xs text-muted-foreground">Affiliate's earnings cut</p>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createDiscount.isPending || updateDiscount.isPending}>
                {editingDiscount ? "Save Changes" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete affiliate?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove the affiliate code. All associated sales history will remain.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
