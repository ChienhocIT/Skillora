"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, Printer } from "lucide-react";

import { Doodle, Mascot, StickerBadge } from "@/components/art";
import { ErrorState } from "@/components/data-state";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { learnerApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { celebrate } from "@/lib/motion";
import { externalUrl } from "@/lib/safe-url";

export function CertificateDialog({ enrollmentId }: { enrollmentId: number }) {
  const [open, setOpen] = React.useState(false);
  const certificate = useQuery({
    queryKey: ["certificate", enrollmentId],
    queryFn: () => learnerApi.certificate(enrollmentId),
    enabled: open,
    retry: false,
  });
  const data = certificate.data;
  const pdfUrl = externalUrl(data?.pdfUrl);

  React.useEffect(() => {
    if (open && data) celebrate(28);
  }, [open, data]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <Award aria-hidden="true" /> Certificate
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Your certificate</DialogTitle>
          <DialogDescription>Anyone can ask Skillora to check the code printed on it.</DialogDescription>
        </DialogHeader>
        {certificate.isLoading ? <Skeleton className="h-72" /> : null}
        {certificate.isError ? (
          <ErrorState title="No certificate yet" message={certificate.error.message} onRetry={() => certificate.refetch()} />
        ) : null}
        {data ? (
          <div id="certificate" className="sticker sticker-gold relative overflow-hidden px-6 py-8 text-center sm:px-12">
            <Doodle kind="star" color="#fff" className="absolute top-4 left-4 w-10 -rotate-12" />
            <Doodle kind="heart" color="#ff6b6b" className="absolute right-5 bottom-5 w-9 rotate-12" />
            <StickerBadge kind="shield" color="#ff6b6b" className="absolute top-4 right-4 w-14 rotate-8" />
            <Mascot who="pencil" mood="celebrating" className="mx-auto w-28" />
            <p className="mt-3 text-sm font-medium">This certifies that</p>
            <p className="mt-1 text-3xl leading-tight font-extrabold tracking-[-0.045em]">{data.studentName}</p>
            <p className="mt-3 text-sm font-medium">finished every lesson of</p>
            <p className="mt-1 text-xl leading-snug font-extrabold">{data.courseTitle}</p>
            <div className="dashed-rule mt-6 flex flex-wrap justify-between gap-2 pt-4 text-[13px] font-medium">
              <span>{formatDate(data.issuedAt)}</span>
              <span className="[overflow-wrap:anywhere]">{data.certificateCode}</span>
            </div>
          </div>
        ) : null}
        {data ? (
          <DialogFooter>
            {pdfUrl ? (
              <Button asChild variant="outline">
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  Open PDF
                </a>
              </Button>
            ) : null}
            <Button onClick={() => window.print()}>
              <Printer aria-hidden="true" /> Print or save as PDF
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
