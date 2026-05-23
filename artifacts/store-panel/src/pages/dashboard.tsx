import { AdminLayout } from "@/components/layout/AdminLayout";
import { useGetStats, useListSales } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  CreditCard, 
  TrendingUp, 
  Package, 
  Ticket, 
  Clock, 
  CheckCircle2, 
  XCircle 
} from "lucide-react";
import { format } from "date-fns";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const { data: sales, isLoading: salesLoading } = useListSales();

  const formatSAR = (amount: number) => {
    return new Intl.NumberFormat("en-SA", {
      style: "currency",
      currency: "SAR",
    }).format(amount);
  };

  const statCards = [
    {
      title: "Total Revenue",
      value: stats ? formatSAR(stats.totalRevenue) : null,
      icon: CreditCard,
      color: "text-primary",
    },
    {
      title: "Net Profit",
      value: stats ? formatSAR(stats.totalProfit) : null,
      icon: TrendingUp,
      color: "text-emerald-500",
    },
    {
      title: "Pending Sales",
      value: stats?.pendingSales,
      icon: Clock,
      color: "text-amber-500",
    },
    {
      title: "Total Products",
      value: stats?.totalProducts,
      icon: Package,
      color: "text-blue-500",
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Overview of your store performance</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card, i) => (
            <Card key={i} className="border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.title}
                </CardTitle>
                <card.icon className={`w-4 h-4 ${card.color}`} />
              </CardHeader>
              <CardContent>
                {statsLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold text-foreground">{card.value}</div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="col-span-2 border-border bg-card">
            <CardHeader>
              <CardTitle className="text-lg">Recent Sales</CardTitle>
            </CardHeader>
            <CardContent>
              {salesLoading ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : sales && sales.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                      <tr>
                        <th className="px-4 py-3 font-medium">Product</th>
                        <th className="px-4 py-3 font-medium">Buyer</th>
                        <th className="px-4 py-3 font-medium">Price</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {sales.slice(0, 10).map((sale) => (
                        <tr key={sale.id} className="hover:bg-muted/50 transition-colors">
                          <td className="px-4 py-3 font-medium text-foreground">{sale.productName || 'Unknown Product'}</td>
                          <td className="px-4 py-3 text-muted-foreground">{sale.buyerUsername || 'Anonymous'}</td>
                          <td className="px-4 py-3">{formatSAR(sale.finalPrice)}</td>
                          <td className="px-4 py-3">
                            {sale.status === 'completed' && <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"><CheckCircle2 className="w-3.5 h-3.5" /> Completed</span>}
                            {sale.status === 'pending' && <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-500 border border-amber-500/20"><Clock className="w-3.5 h-3.5" /> Pending</span>}
                            {sale.status === 'cancelled' && <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium bg-destructive/10 text-destructive border border-destructive/20"><XCircle className="w-3.5 h-3.5" /> Cancelled</span>}
                          </td>
                          <td className="px-4 py-3 text-right text-muted-foreground">
                            {format(new Date(sale.createdAt), "MMM d, yyyy")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No sales recorded yet.
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="text-lg">Sale Conversion</CardTitle>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-emerald-500 flex items-center gap-2"><CheckCircle2 className="w-4 h-4"/> Completed</span>
                      <span className="font-medium">{stats?.completedSales}</span>
                    </div>
                    <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${stats?.totalSales ? (stats.completedSales / stats.totalSales) * 100 : 0}%` }} />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-amber-500 flex items-center gap-2"><Clock className="w-4 h-4"/> Pending</span>
                      <span className="font-medium">{stats?.pendingSales}</span>
                    </div>
                    <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500" style={{ width: `${stats?.totalSales ? (stats.pendingSales / stats.totalSales) * 100 : 0}%` }} />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-destructive flex items-center gap-2"><XCircle className="w-4 h-4"/> Cancelled</span>
                      <span className="font-medium">{stats?.cancelledSales}</span>
                    </div>
                    <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-destructive" style={{ width: `${stats?.totalSales ? (stats.cancelledSales / stats.totalSales) * 100 : 0}%` }} />
                    </div>
                  </div>
                  
                  <div className="pt-4 border-t border-border flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Total Transactions</span>
                    <span className="font-bold text-lg text-foreground">{stats?.totalSales}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
