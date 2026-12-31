"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Mascot } from "@/components/art";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { CourseForm } from "@/features/instructor/course-form";
import { instructorApi } from "@/lib/api";

const checklist = [
  "A result learners can name",
  "At least one category",
  "What learners must know first",
  "Lessons with a quiz or an assignment",
];

export function CourseCreatePage() {
  const router = useRouter();
  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => instructorApi.createCourse(body),
    onSuccess: (course) => {
      toast.success("Course draft created");
      router.push(`/instructor/courses/${course.id}`);
    },
    onError: (error) => toast.error((error as Error).message),
  });

  return (
    <AppShell>
      <PageHeader title="New course" description="Start with the basics. You add sections and lessons on the next page." />
      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_290px]">
        <Card>
          <CardContent>
            <CourseForm submitLabel="Create course draft" pending={create.isPending} onSubmit={(body) => create.mutate(body)} />
          </CardContent>
        </Card>
        <aside className="note rotate-[0.8deg] p-5 xl:sticky xl:top-8">
          <Mascot who="owl" mood="thinking" className="mx-auto w-28" />
          <h2 className="mt-2 text-lg font-extrabold">What an admin looks for</h2>
          <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-[15px] leading-6">
            {checklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </aside>
      </div>
    </AppShell>
  );
}
