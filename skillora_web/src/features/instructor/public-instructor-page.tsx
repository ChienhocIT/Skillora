"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Globe, MapPin, PlayCircle } from "lucide-react";

import { Doodle } from "@/components/art";
import { ErrorState, PageSkeleton } from "@/components/data-state";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { publicInstructorApi } from "@/lib/api";
import { externalUrl } from "@/lib/safe-url";

export function PublicInstructorPage({ instructorId }: { instructorId: number }) {
  const instructor = useQuery({
    queryKey: ["public-instructor", instructorId],
    queryFn: () => publicInstructorApi.get(instructorId),
    enabled: Number.isFinite(instructorId),
  });
  const profile = instructor.data;
  const name = profile?.fullName ?? "Skillora Instructor";
  const headline = profile?.title ?? profile?.headline;
  const website = externalUrl(profile?.website);
  const introVideo = externalUrl(profile?.introVideoUrl);

  return (
    <MarketplaceLayout>
      {instructor.isLoading ? <PageSkeleton rows={4} /> : null}
      {instructor.isError ? <ErrorState message={instructor.error.message} onRetry={() => instructor.refetch()} /> : null}
      {profile ? (
        <>
          <section className="sticker sticker-lilac relative grid items-center gap-8 overflow-hidden px-6 py-9 sm:grid-cols-[auto_1fr] sm:px-10">
            <Doodle kind="spark" color="#ffd23f" className="absolute top-6 right-8 w-9 max-sm:hidden" />
            <UserAvatar name={name} src={profile.avatarUrl} className="size-36 animate-stick text-5xl sm:size-44" />
            <div className="min-w-0">
              {profile.verified ? (
                <Badge variant="mint" className="-rotate-2">
                  <BadgeCheck aria-hidden="true" /> Verified instructor
                </Badge>
              ) : null}
              <h1 className="mt-3 text-4xl leading-tight font-extrabold tracking-[-0.05em] [overflow-wrap:anywhere] sm:text-5xl">{name}</h1>
              {headline ? <p className="mt-2 text-lg leading-7">{headline}</p> : null}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {introVideo ? (
                  <Button asChild>
                    <a href={introVideo} target="_blank" rel="noopener noreferrer">
                      <PlayCircle aria-hidden="true" /> Watch the intro
                    </a>
                  </Button>
                ) : null}
                {website ? (
                  <Button asChild variant="outline">
                    <a href={website} target="_blank" rel="noopener noreferrer">
                      <Globe aria-hidden="true" /> Website
                    </a>
                  </Button>
                ) : null}
                {profile.location ? (
                  <span className="flex items-center gap-2 font-medium">
                    <MapPin aria-hidden="true" className="size-5" /> {profile.location}
                  </span>
                ) : null}
              </div>
            </div>
          </section>
          <section className="max-w-[72ch]">
            <h2 className="text-2xl font-extrabold">About</h2>
            <p className="mt-3 text-base leading-8 whitespace-pre-wrap">{profile.bio || profile.expertise || "This instructor has not written a bio yet."}</p>
            {profile.bio && profile.expertise ? (
              <>
                <h2 className="mt-8 text-2xl font-extrabold">Teaches</h2>
                <p className="mt-3 text-base leading-8">{profile.expertise}</p>
              </>
            ) : null}
            <Button asChild variant="outline" className="mt-8">
              <Link href="/#courses">Browse all courses</Link>
            </Button>
          </section>
        </>
      ) : null}
    </MarketplaceLayout>
  );
}
