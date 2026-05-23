import { useState } from "react";
import { useLocation } from "wouter";
import { Ticket, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Login() {
  const [, setLocation] = useLocation();
  const [key, setKey] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (key.trim()) {
      localStorage.setItem("adminKey", key.trim());
      setLocation("/");
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center space-y-2 text-center">
          <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20 mb-4">
            <Ticket className="w-6 h-6 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Control Center</h1>
          <p className="text-sm text-muted-foreground">
            Enter your admin key to access the store dashboard
          </p>
        </div>

        <div className="bg-card border border-border p-6 rounded-xl shadow-lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2 relative">
              <Lock className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input
                type="password"
                placeholder="ADMIN_SECRET_KEY"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                className="pl-10 bg-background border-border"
                autoFocus
              />
            </div>
            <Button type="submit" className="w-full font-medium" disabled={!key.trim()}>
              Authenticate
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
