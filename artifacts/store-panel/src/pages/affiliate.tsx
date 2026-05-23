import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Wallet, ShoppingCart, Percent, Edit3, XCircle, CheckCircle2, Clock, LogOut, AlertTriangle, Copy, ArrowRight, UserPlus, Hash } from "lucide-react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Toaster } from "sonner";

const API_BASE = "/api";

interface AffiliateStats {
  id: number;
  code: string;
  walletNumber: string;
  email: string | null;
  discountPercent: number;
  commissionPercent: number;
  affiliateName: string;
  totalSales: number;
  completedSales: number;
  cancelledSales: number;
  pendingSales: number;
  totalRevenue: number;
  totalProfit: number;
}

interface Sale {
  id: number;
  productName: string | null;
  finalPrice: number;
  affiliateCommission: number | null;
  status: "pending" | "completed" | "cancelled";
  createdAt: string;
}

type View = "landing" | "dashboard";

export default function AffiliatePage() {
  const [view, setView] = useState<View>("landing");
  const [stats, setStats] = useState<AffiliateStats | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [salesLoading, setSalesLoading] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [codeUpdating, setCodeUpdating] = useState(false);

  // Landing form state
  const [walletInput, setWalletInput] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [signupMode, setSignupMode] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupResult, setSignupResult] = useState<{ walletNumber: string; code: string } | null>(null);

  const formatSAR = (n: number) =>
    new Intl.NumberFormat("ar-SA", { style: "currency", currency: "SAR" }).format(n);

  // ── Login with wallet number ───────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletInput.trim()) return;
    setLoginLoading(true);
    try {
      const res = await fetch(`${API_BASE}/affiliate/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletNumber: walletInput.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || "رقم المحفظة غير صحيح");
        return;
      }
      const data: AffiliateStats = await res.json();
      setStats(data);
      setView("dashboard");
      fetchSales(data.code);
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setLoginLoading(false);
    }
  };

  // ── Signup ────────────────────────────────────────────────────────────────
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupEmail.trim() || !signupName.trim()) return;
    setSignupLoading(true);
    try {
      const res = await fetch(`${API_BASE}/affiliate/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: signupEmail.trim(), affiliateName: signupName.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || "فشل التسجيل");
        return;
      }
      const data = await res.json();
      setSignupResult({ walletNumber: data.walletNumber, code: data.code });
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSignupLoading(false);
    }
  };

  // ── Fetch sales ───────────────────────────────────────────────────────────
  const fetchSales = async (code: string) => {
    setSalesLoading(true);
    try {
      const res = await fetch(`${API_BASE}/affiliate/${code}/sales`);
      if (res.ok) setSales(await res.json());
    } finally {
      setSalesLoading(false);
    }
  };

  // ── Change code ───────────────────────────────────────────────────────────
  const handleUpdateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !stats) return;
    setCodeUpdating(true);
    try {
      const res = await fetch(`${API_BASE}/affiliate/${stats.code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newCode: newCode.toUpperCase() }),
      });
      if (!res.ok) { toast.error("الكود مستخدم بالفعل أو غير صحيح"); return; }
      const data: AffiliateStats = await res.json();
      setStats(data);
      setSales([]);
      fetchSales(data.code);
      setIsEditOpen(false);
      toast.success("تم تحديث كود الخصم بنجاح");
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setCodeUpdating(false);
    }
  };

  // ── LANDING VIEW ─────────────────────────────────────────────────────────
  if (view === "landing") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <Toaster position="top-center" richColors />
        <div className="w-full max-w-md space-y-4">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-primary/20">
              <Wallet className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">لوحة المسوّق</h1>
            <p className="text-muted-foreground mt-1 text-sm">أدخل رقم محفظتك لعرض إحصائياتك</p>
          </div>

          {/* Signup result */}
          {signupResult && (
            <Card className="bg-emerald-500/10 border-emerald-500/30">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center gap-2 text-emerald-500 font-bold text-lg">
                  <CheckCircle2 className="w-5 h-5" /> تم التسجيل بنجاح!
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between bg-background/50 rounded-lg p-3">
                    <span className="text-muted-foreground">رقم محفظتك</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-foreground text-base">{signupResult.walletNumber}</span>
                      <button onClick={() => { navigator.clipboard.writeText(signupResult!.walletNumber); toast.success("تم نسخ رقم المحفظة"); }}>
                        <Copy className="w-4 h-4 text-muted-foreground hover:text-primary" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between bg-background/50 rounded-lg p-3">
                    <span className="text-muted-foreground">كود الخصم</span>
                    <span className="font-mono font-bold text-primary text-base tracking-wider">{signupResult.code}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-xs text-amber-500">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>احتفظ برقم محفظتك في مكان آمن — لا يمكن استرداده في حال ضياعه. لا تشاركه مع أحد.</span>
                </div>
                <Button className="w-full" onClick={() => { setWalletInput(signupResult!.walletNumber); setSignupResult(null); setSignupMode(false); }}>
                  الدخول إلى لوحتي <ArrowRight className="w-4 h-4 mr-2" />
                </Button>
              </CardContent>
            </Card>
          )}

          {!signupResult && (
            <>
              {!signupMode ? (
                /* Login form */
                <Card className="bg-card border-border">
                  <CardContent className="p-6">
                    <form onSubmit={handleLogin} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="wallet" className="text-right block text-sm font-medium">رقم المحفظة</Label>
                        <div className="relative">
                          <Hash className="absolute right-3 top-2.5 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="wallet"
                            value={walletInput}
                            onChange={(e) => setWalletInput(e.target.value.replace(/\D/g, ""))}
                            placeholder="أدخل رقم محفظتك المكوّن من 8 أرقام"
                            className="pr-10 font-mono text-base ltr text-left"
                            dir="ltr"
                            maxLength={8}
                            required
                          />
                        </div>
                      </div>
                      <Button type="submit" className="w-full" disabled={loginLoading || walletInput.length < 6}>
                        {loginLoading ? "جاري التحقق..." : "دخول"}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              ) : (
                /* Signup form */
                <Card className="bg-card border-border">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-2 mb-5">
                      <UserPlus className="w-5 h-5 text-primary" />
                      <h2 className="font-bold text-foreground">تسجيل مسوّق جديد</h2>
                    </div>
                    <form onSubmit={handleSignup} className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-right block text-sm">اسمك</Label>
                        <Input value={signupName} onChange={(e) => setSignupName(e.target.value)} placeholder="مثال: سعد الغامدي" required />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-right block text-sm">البريد الإلكتروني</Label>
                        <Input type="email" value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)} placeholder="example@email.com" dir="ltr" className="ltr text-left" required />
                      </div>
                      <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-xs text-amber-500">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>بعد التسجيل ستحصل على رقم محفظة ورمز خصم. لا تشاركهما مع أحد.</span>
                      </div>
                      <div className="flex gap-2">
                        <Button type="button" variant="outline" className="flex-1" onClick={() => setSignupMode(false)}>رجوع</Button>
                        <Button type="submit" className="flex-1" disabled={signupLoading}>
                          {signupLoading ? "جاري التسجيل..." : "تسجيل"}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              {!signupMode && (
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">مسوّق جديد؟</p>
                  <button onClick={() => setSignupMode(true)} className="text-sm text-primary hover:underline font-medium mt-1">
                    سجّل هنا للحصول على كود الخصم ورقم المحفظة
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // ── DASHBOARD VIEW ────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8" dir="rtl">
      <Toaster position="top-center" richColors />
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 bg-card border border-border p-5 rounded-2xl">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-foreground">مرحباً، <span className="text-primary">{stats?.affiliateName}</span></h1>
            </div>
            <p className="text-muted-foreground text-xs mt-1">رقم محفظتك: <span className="font-mono text-foreground">{stats?.walletNumber}</span></p>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* Code badge */}
            <div className="flex-1 sm:flex-none bg-background border border-border rounded-xl p-3 flex items-center gap-3">
              <div>
                <p className="text-xs text-muted-foreground">كود الخصم</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono font-bold text-primary tracking-wider bg-primary/10 px-2 py-0.5 rounded border border-primary/20">{stats?.code}</span>
                  <button onClick={() => { setNewCode(stats?.code || ""); setIsEditOpen(true); }} className="text-muted-foreground hover:text-primary">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="h-10 w-px bg-border" />
              <div>
                <p className="text-xs text-muted-foreground">خصم العملاء</p>
                <span className="font-bold text-emerald-500">{stats?.discountPercent}%</span>
              </div>
              <div className="h-10 w-px bg-border" />
              <div>
                <p className="text-xs text-muted-foreground">عمولتك</p>
                <span className="font-bold text-blue-400">{stats?.commissionPercent}%</span>
              </div>
            </div>

            <Button variant="ghost" size="icon" onClick={() => { setStats(null); setSales([]); setView("landing"); setWalletInput(""); }} title="تسجيل الخروج">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "إجمالي الأرباح", value: formatSAR(stats?.totalProfit || 0), icon: <Wallet className="w-4 h-4 text-emerald-500" />, color: "text-emerald-500" },
            { label: "إجمالي المبيعات", value: String(stats?.totalSales || 0), icon: <ShoppingCart className="w-4 h-4 text-primary" />, color: "text-foreground" },
            { label: "مكتملة", value: String(stats?.completedSales || 0), icon: <CheckCircle2 className="w-4 h-4 text-blue-400" />, color: "text-foreground" },
            { label: "ملغاة / معلقة", value: String((stats?.cancelledSales || 0) + (stats?.pendingSales || 0)), icon: <XCircle className="w-4 h-4 text-destructive" />, color: "text-foreground" },
          ].map((s) => (
            <Card key={s.label} className="bg-card border-border">
              <CardContent className="p-5">
                <div className="flex justify-between items-center mb-3">
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  {s.icon}
                </div>
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Revenue card */}
        <Card className="bg-card border-border">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">إجمالي مبيعاتك (قيمة الطلبات المكتملة)</p>
              <p className="text-2xl font-bold text-foreground mt-1">{formatSAR(stats?.totalRevenue || 0)}</p>
            </div>
            <div className="text-left">
              <p className="text-sm text-muted-foreground">عمولتك من المبيعات</p>
              <p className="text-2xl font-bold text-emerald-500 mt-1">{formatSAR(stats?.totalProfit || 0)}</p>
            </div>
          </CardContent>
        </Card>

        {/* Sales table */}
        <Card className="bg-card border-border overflow-hidden">
          <div className="p-5 border-b border-border">
            <h2 className="text-lg font-bold">سجل المبيعات</h2>
            <p className="text-xs text-muted-foreground mt-0.5">العمليات التي تمت بكود الخصم الخاص بك</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-5 py-3">رقم العملية</th>
                  <th className="px-5 py-3">المنتج</th>
                  <th className="px-5 py-3">المبلغ</th>
                  <th className="px-5 py-3">عمولتك</th>
                  <th className="px-5 py-3">الحالة</th>
                  <th className="px-5 py-3">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {salesLoading
                  ? [...Array(4)].map((_, i) => <tr key={i}><td colSpan={6} className="p-3"><Skeleton className="h-5 w-full" /></td></tr>)
                  : sales.length > 0
                    ? sales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-5 py-3 font-mono text-xs text-muted-foreground">#{sale.id.toString().padStart(4, "0")}</td>
                        <td className="px-5 py-3 font-medium">{sale.productName || "منتج"}</td>
                        <td className="px-5 py-3">{formatSAR(sale.finalPrice)}</td>
                        <td className="px-5 py-3 font-bold text-emerald-500">{sale.affiliateCommission != null ? formatSAR(sale.affiliateCommission) : "—"}</td>
                        <td className="px-5 py-3">
                          {sale.status === "completed" && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"><CheckCircle2 className="w-3 h-3" /> مكتملة</span>}
                          {sale.status === "pending" && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-amber-500/10 text-amber-500 border border-amber-500/20"><Clock className="w-3 h-3" /> معلقة</span>}
                          {sale.status === "cancelled" && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs bg-destructive/10 text-destructive border border-destructive/20"><XCircle className="w-3 h-3" /> ملغاة</span>}
                        </td>
                        <td className="px-5 py-3 text-muted-foreground text-xs">{format(new Date(sale.createdAt), "yyyy/MM/dd HH:mm")}</td>
                      </tr>
                    ))
                    : <tr><td colSpan={6} className="px-5 py-12 text-center text-muted-foreground"><ShoppingCart className="w-10 h-10 mx-auto mb-3 opacity-40" /><p>لا توجد مبيعات بعد</p></td></tr>
                }
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Edit code dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[360px]" dir="rtl">
          <DialogHeader><DialogTitle className="text-right">تغيير كود الخصم</DialogTitle></DialogHeader>
          <form onSubmit={handleUpdateCode} className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="text-right block text-sm">الكود الجديد (2-4 أحرف)</Label>
              <Input
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                placeholder="مثال: VIP"
                maxLength={4}
                minLength={2}
                className="font-mono text-center uppercase text-lg tracking-widest"
                dir="ltr"
                required
              />
              <p className="text-xs text-muted-foreground text-right">ملاحظة: تأكد من حفظ كودك الجديد بعد التغيير.</p>
            </div>
            <DialogFooter className="flex-row justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsEditOpen(false)}>إلغاء</Button>
              <Button type="submit" size="sm" disabled={codeUpdating || newCode.length < 2}>حفظ</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
