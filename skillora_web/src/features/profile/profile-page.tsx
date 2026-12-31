"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import { StickerBook } from "@/features/profile/sticker-book";
import { profileApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { externalUrl } from "@/lib/safe-url";
import type { Profile } from "@/lib/types";

export function ProfilePage() {
  const profile = useQuery({
    queryKey: queryKeys.profile,
    queryFn: () => profileApi.me(),
  });

  return (
    <AppShell>
      <PageHeader title="Profile" description="This is how other learners and instructors see you." />
      {profile.isLoading ? <PageSkeleton rows={4} /> : null}
      {profile.isError ? <ErrorState message={(profile.error as Error).message} onRetry={() => profile.refetch()} /> : null}
      {profile.data ? (
        <ProfileEditor profile={profile.data} />
      ) : null}
    </AppShell>
  );
}

function ProfileEditor({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<Partial<Profile>>(profile);
  const update = useMutation({
    mutationFn: () => profileApi.updateMe(form),
    onSuccess: () => {
      toast.success("Profile updated");
      queryClient.invalidateQueries({ queryKey: queryKeys.profile });
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
    onError: (error) => toast.error((error as Error).message),
  });
  const set = (key: keyof Profile, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const text = (key: "fullName" | "headline" | "phone" | "website" | "location" | "avatarUrl", props: React.ComponentProps<typeof Input> = {}) =>
    function ProfileInput(control: { id: string }) {
      return <Input {...control} {...props} value={form[key] ?? ""} onChange={(event) => set(key, event.target.value)} />;
    };
  const website = externalUrl(form.website);

  return (
    <div className="grid items-start gap-7 xl:grid-cols-[270px_minmax(0,1fr)]">
      <section aria-label="Preview" className="sticker sticker-lilac grid justify-items-center gap-4 p-6 text-center">
        <UserAvatar name={form.fullName || profile.email} src={externalUrl(form.avatarUrl)} className="size-28 text-4xl" />
        <div className="grid max-w-full gap-1">
          <h2 className="text-xl leading-tight font-extrabold [overflow-wrap:anywhere]">{form.fullName || "Your name"}</h2>
          {form.headline ? <p className="text-sm leading-5">{form.headline}</p> : null}
          <p className="text-[13px] text-muted-foreground [overflow-wrap:anywhere]">{profile.email}</p>
        </div>
        {form.location || website || form.phone ? (
          <ul className="dashed-rule grid w-full gap-2 pt-4 text-left text-sm">
            {form.location ? (
              <li className="flex items-center gap-2.5">
                <MapPin aria-hidden="true" className="size-4 shrink-0" /> {form.location}
              </li>
            ) : null}
            {website ? (
              <li className="flex min-w-0 items-center gap-2.5">
                <Globe aria-hidden="true" className="size-4 shrink-0" />
                <a href={website} target="_blank" rel="noopener noreferrer" className="truncate font-extrabold underline underline-offset-4">
                  {new URL(website).hostname}
                </a>
              </li>
            ) : null}
            {form.phone ? (
              <li className="flex items-center gap-2.5">
                <Phone aria-hidden="true" className="size-4 shrink-0" /> {form.phone}
              </li>
            ) : null}
          </ul>
        ) : null}
      </section>

      <div className="grid min-w-0 gap-7">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Your details</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-5"
              onSubmit={(event) => {
                event.preventDefault();
                update.mutate();
              }}
            >
              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Full name">{text("fullName", { autoComplete: "name" })}</Field>
                <Field label="Email" hint="Your sign-in address cannot be changed here.">
                  {(control) => <Input {...control} value={profile.email} disabled />}
                </Field>
                <Field label="Headline">{text("headline", { placeholder: "Full-stack developer and educator" })}</Field>
                <Field label="Phone">{text("phone", { type: "tel", autoComplete: "tel", placeholder: "+84 ..." })}</Field>
                <Field label="Website">{text("website", { type: "url", placeholder: "https://..." })}</Field>
                <Field label="Location">{text("location", { placeholder: "Ho Chi Minh City, Vietnam" })}</Field>
              </div>
              <Field label="Photo link" hint="A web address that ends in an image, starting with https://">
                {text("avatarUrl", { type: "url", placeholder: "https://example.com/your-photo.jpg" })}
              </Field>
              <Field label="About you">
                {(control) => (
                  <Textarea {...control} rows={5} value={form.bio ?? ""} onChange={(event) => set("bio", event.target.value)} placeholder="What do you do, and what are you learning?" />
                )}
              </Field>
              <Button type="submit" className="w-fit" disabled={update.isPending}>
                {update.isPending ? "Saving" : "Save profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Sticker book</h2>
            </CardTitle>
            <CardDescription>A page just for you. It is saved in this browser only.</CardDescription>
          </CardHeader>
          <CardContent>
            <StickerBook />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
