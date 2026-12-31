"use client";

import Image from "next/image";
import { useState } from "react";

import { CourseCover } from "@/components/art";
import { cn } from "@/lib/utils";

/** The course picture, or a drawn sticker cover when there is none or it fails to load. */
export function CourseThumbnail({
  src,
  title,
  sizes,
  priority = false,
  className,
}: {
  src?: string | null;
  title: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) return <CourseCover title={title} />;
  return (
    <Image
      src={src}
      alt={title}
      fill
      sizes={sizes}
      priority={priority}
      className={cn("object-cover", className)}
      onError={() => setFailedSrc(src)}
    />
  );
}
