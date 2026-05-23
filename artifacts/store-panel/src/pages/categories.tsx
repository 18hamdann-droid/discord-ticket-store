import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { 
  useListCategories, 
  useCreateCategory, 
  useUpdateCategory, 
  useDeleteCategory,
  getListCategoriesQueryKey,
  Category
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from "@/components/ui/dialog";
import { Folder, Plus, Pencil, Trash2, ArrowRight } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export default function Categories() {
  const queryClient = useQueryClient();
  const { data: categories, isLoading } = useListCategories();
  
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  
  const [formData, setFormData] = useState({ name: "", parentId: "null" });
  
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const handleOpenCreate = () => {
    setEditingCategory(null);
    setFormData({ name: "", parentId: "null" });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (category: Category) => {
    setEditingCategory(category);
    setFormData({ 
      name: category.name, 
      parentId: category.parentId ? String(category.parentId) : "null" 
    });
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    const parentId = formData.parentId === "null" ? null : Number(formData.parentId);

    if (editingCategory) {
      updateCategory.mutate(
        { id: editingCategory.id, data: { name: formData.name, parentId } },
        {
          onSuccess: () => {
            toast.success("Category updated");
            queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
            setIsFormOpen(false);
          },
          onError: () => toast.error("Failed to update category")
        }
      );
    } else {
      createCategory.mutate(
        { data: { name: formData.name, parentId } },
        {
          onSuccess: () => {
            toast.success("Category created");
            queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
            setIsFormOpen(false);
          },
          onError: () => toast.error("Failed to create category")
        }
      );
    }
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deleteCategory.mutate(
      { id: deleteId },
      {
        onSuccess: () => {
          toast.success("Category deleted");
          queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
          setDeleteId(null);
        },
        onError: () => {
          toast.error("Failed to delete category");
          setDeleteId(null);
        }
      }
    );
  };

  const renderCategoryTree = (cats: Category[], depth = 0) => {
    return cats.map(cat => (
      <div key={cat.id} className="mb-2">
        <div 
          className="flex items-center justify-between p-3 bg-card border border-border rounded-lg hover:border-primary/50 transition-colors"
          style={{ marginLeft: `${depth * 1.5}rem` }}
        >
          <div className="flex items-center gap-3">
            {depth > 0 ? <ArrowRight className="w-4 h-4 text-muted-foreground" /> : <Folder className="w-4 h-4 text-primary" />}
            <span className="font-medium text-foreground">{cat.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => handleOpenEdit(cat)}>
              <Pencil className="w-4 h-4" />
            </Button>
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => setDeleteId(cat.id)}>
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
        {cat.children && cat.children.length > 0 && (
          <div className="mt-2">
            {renderCategoryTree(cat.children, depth + 1)}
          </div>
        )}
      </div>
    ));
  };

  // Flatten categories for dropdown
  const flattenCategories = (cats: Category[], prefix = ""): {id: number, name: string}[] => {
    let result: {id: number, name: string}[] = [];
    cats.forEach(cat => {
      result.push({ id: cat.id, name: prefix + cat.name });
      if (cat.children && cat.children.length > 0) {
        result = result.concat(flattenCategories(cat.children, prefix + "-- "));
      }
    });
    return result;
  };

  const flatCats = categories ? flattenCategories(categories) : [];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Categories</h1>
            <p className="text-muted-foreground mt-1">Organize your digital products</p>
          </div>
          <Button onClick={handleOpenCreate} className="gap-2">
            <Plus className="w-4 h-4" /> Add Category
          </Button>
        </div>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle>Category Tree</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-[90%] ml-[10%]" />
                <Skeleton className="h-12 w-[80%] ml-[20%]" />
              </div>
            ) : categories && categories.length > 0 ? (
              <div className="space-y-2">
                {renderCategoryTree(categories)}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No categories found. Create one to get started.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingCategory ? "Edit Category" : "Add Category"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Subscriptions"
                autoFocus
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentId">Parent Category</Label>
              <select
                id="parentId"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={formData.parentId}
                onChange={(e) => setFormData({ ...formData, parentId: e.target.value })}
              >
                <option value="null">None (Root Category)</option>
                {flatCats.map(cat => (
                  <option key={cat.id} value={cat.id} disabled={editingCategory?.id === cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createCategory.isPending || updateCategory.isPending}>
                {editingCategory ? "Save Changes" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the category. Make sure there are no products associated with it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
