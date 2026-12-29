import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Logo } from "@/components/Logo";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { loginSchema } from "@/lib/validation";

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginForm) => {
    try {
      setSubmitting(true);
      await login(data.email, data.password);
      toast.success("Welcome back to BriefReady!");
      navigate("/app");
    } catch (e: any) {
      toast.error(e.message || "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    try {
      setDemoLoading(true);
      await loginDemo();
      toast.success("Signed into Demo Workspace");
      navigate("/app");
    } catch (e: any) {
      toast.error(e.message || "Demo sign in failed");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 p-4">
      <Link to="/" className="mb-6">
        <Logo showTagline />
      </Link>

      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center pb-3">
          <CardTitle className="text-2xl">Sign in to BriefReady</CardTitle>
          <CardDescription>Access your evidence-backed projects and briefs.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            type="button"
            variant="navy"
            className="w-full"
            onClick={handleDemo}
            disabled={demoLoading}
          >
            <Sparkles className="h-4 w-4" />
            {demoLoading ? "Loading Demo Workspace…" : "One-Click Demo Workspace (No Signup)"}
          </Button>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-card px-2 text-muted-foreground">or continue with email</span>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@studio.com" {...register("email")} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="••••••••" {...register("password")} />
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign in"} <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="text-center text-xs text-muted-foreground pt-1">
            Don't have an account?{" "}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create one
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
