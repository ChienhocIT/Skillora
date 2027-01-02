"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Field } from "@/components/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, authApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { internalPath } from "@/lib/safe-url";
import type { AuthResponse } from "@/lib/types";

const email = z.string().email("Enter an email address, like name@example.com");

const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

const registerSchema = z
  .object({
    fullName: z.string().min(2, "Full name is required"),
    email,
    password: z.string().min(8, "Use at least 8 characters"),
    role: z.enum(["STUDENT", "INSTRUCTOR"]),
    instructorTitle: z.string().optional(),
    instructorExpertise: z.string().optional(),
  })
  .refine((data) => data.role === "STUDENT" || Boolean(data.instructorTitle?.trim()), {
    message: "Instructor title is required",
    path: ["instructorTitle"],
  });

const forgotSchema = z.object({
  email,
});

const resetSchema = z.object({
  token: z.string().min(10, "Reset token is required"),
  password: z.string().min(8, "Use at least 8 characters"),
});

function roleHome(auth: AuthResponse) {
  if (auth.user.roles.includes("ADMIN")) {
    return "/admin";
  }
  if (auth.user.roles.includes("INSTRUCTOR")) {
    return "/instructor";
  }
  return "/dashboard";
}

function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    return error.errors?.[0] ?? error.message;
  }
  return "Request failed. Please try again.";
}

const subscribeToClient = () => () => {};

function useFormReady() {
  return React.useSyncExternalStore(subscribeToClient, () => true, () => false);
}

export function LoginForm({ next }: { next?: string }) {
  const ready = useFormReady();
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof loginSchema>) => authApi.login(values),
    onSuccess: (auth) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
      toast.success("Welcome back");
      router.push(internalPath(next) ?? roleHome(auth));
    },
  });

  return (
    <form method="post" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      <fieldset disabled={!ready} className="grid gap-5">
      {mutation.isError ? <Alert variant="destructive"><AlertDescription>{errorMessage(mutation.error)}</AlertDescription></Alert> : null}
      <Field label="Email" error={form.formState.errors.email?.message}>
        {(control) => <Input {...control} type="email" autoComplete="email" {...form.register("email")} />}
      </Field>
      <Field label="Password" error={form.formState.errors.password?.message}>
        {(control) => <Input {...control} type="password" autoComplete="current-password" {...form.register("password")} />}
      </Field>
      <Button asChild variant="link" size="sm" className="w-fit px-0">
        <Link href="/forgot-password">Forgot password</Link>
      </Button>
      <Button type="submit" size="lg" className="w-full" disabled={!ready || mutation.isPending}>
        {mutation.isPending ? "Signing in" : "Sign in"}
      </Button>
      </fieldset>
    </form>
  );
}

export function RegisterForm() {
  const ready = useFormReady();
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      role: "STUDENT",
      instructorTitle: "",
      instructorExpertise: "",
    },
  });
  const role = useWatch({ control: form.control, name: "role" }) ?? "STUDENT";

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof registerSchema>) => authApi.register(values),
    onSuccess: (auth) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
      toast.success("Account created. Check your inbox to verify your email.");
      router.push(roleHome(auth));
    },
  });

  return (
    <form method="post" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      <fieldset disabled={!ready} className="grid gap-5">
      {mutation.isError ? <Alert variant="destructive"><AlertDescription>{errorMessage(mutation.error)}</AlertDescription></Alert> : null}
      <Field label="Full name" error={form.formState.errors.fullName?.message}>
        {(control) => <Input {...control} autoComplete="name" {...form.register("fullName")} />}
      </Field>
      <Field label="Email" error={form.formState.errors.email?.message}>
        {(control) => <Input {...control} type="email" autoComplete="email" {...form.register("email")} />}
      </Field>
      <Field label="Password" error={form.formState.errors.password?.message}>
        {(control) => <Input {...control} type="password" autoComplete="new-password" {...form.register("password")} />}
      </Field>
      <Field label="Join as" error={form.formState.errors.role?.message}>
        {(control) => (
          <Select value={role} onValueChange={(value) => form.setValue("role", value as "STUDENT" | "INSTRUCTOR")}>
            <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="STUDENT">Learner: take courses</SelectItem>
              <SelectItem value="INSTRUCTOR">Instructor: create and sell courses</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Field>
      {role === "INSTRUCTOR" ? (
        <>
          <Field label="Instructor title" error={form.formState.errors.instructorTitle?.message}>
            {(control) => <Input {...control} {...form.register("instructorTitle")} />}
          </Field>
          <Field label="Expertise" error={form.formState.errors.instructorExpertise?.message}>
            {(control) => <Textarea {...control} rows={3} {...form.register("instructorExpertise")} />}
          </Field>
        </>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={!ready || mutation.isPending}>
        {mutation.isPending ? "Creating account" : "Create account"}
      </Button>
      </fieldset>
    </form>
  );
}

export function ForgotPasswordForm() {
  const ready = useFormReady();
  const [resetToken, setResetToken] = React.useState<string | null>(null);
  const form = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof forgotSchema>) => authApi.forgotPassword(values.email),
    onSuccess: (data) => {
      toast.success("Reset request sent");
      setResetToken(data?.resetToken ?? null);
    },
  });

  return (
    <form method="post" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      <fieldset disabled={!ready} className="grid gap-5">
      {mutation.isError ? <Alert variant="destructive"><AlertDescription>{errorMessage(mutation.error)}</AlertDescription></Alert> : null}
      {mutation.isSuccess ? (
        <Alert>
          <AlertDescription>
            If this email has an account, a reset link is on its way.
            {resetToken ? <span className="mt-2 block break-all font-mono text-xs">Dev token: {resetToken}</span> : null}
          </AlertDescription>
        </Alert>
      ) : null}
      <Field label="Email" error={form.formState.errors.email?.message}>
        {(control) => <Input {...control} type="email" autoComplete="email" {...form.register("email")} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={!ready || mutation.isPending}>
        {mutation.isPending ? "Sending" : "Send reset link"}
      </Button>
      </fieldset>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token?: string }) {
  const ready = useFormReady();
  const router = useRouter();
  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token: token ?? "", password: "" },
  });
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof resetSchema>) => authApi.resetPassword(values),
    onSuccess: () => {
      toast.success("Password reset");
      router.push("/login");
    },
  });

  return (
    <form method="post" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      <fieldset disabled={!ready} className="grid gap-5">
      {mutation.isError ? <Alert variant="destructive"><AlertDescription>{errorMessage(mutation.error)}</AlertDescription></Alert> : null}
      <Field label="Reset token" error={form.formState.errors.token?.message}>
        {(control) => <Input {...control} autoComplete="one-time-code" {...form.register("token")} />}
      </Field>
      <Field label="New password" error={form.formState.errors.password?.message}>
        {(control) => <Input {...control} type="password" autoComplete="new-password" {...form.register("password")} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={!ready || mutation.isPending}>
        {mutation.isPending ? "Resetting" : "Reset password"}
      </Button>
      </fieldset>
    </form>
  );
}
