"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { EmptyState, ErrorState, PageSkeleton } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CourseActions } from "@/features/admin/course-actions";
import { adminApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { AdminCourse } from "@/lib/types";

const tabs = [
  ["ALL", "All"],
  ["REVIEWING", "Reviewing"],
  ["PUBLISHED", "Published"],
  ["REJECTED", "Rejected"],
  ["DRAFT", "Drafts"],
] as const;

export function AdminCoursesPage() {
  const [status, setStatus] = React.useState("REVIEWING");
  const [page, setPage] = React.useState(0);
  const courses = useQuery({
    queryKey: [...queryKeys.adminCourses(status), page],
    queryFn: () => adminApi.courses({ status: status === "ALL" ? undefined : status, page, size: 20 }),
  });

  return (
    <>
      <PageHeader title="All Courses" description="Every course on Skillora, by status." />
      <Tabs
        value={status}
        onValueChange={(value) => {
          setStatus(value);
          setPage(0);
        }}
        className="gap-5"
      >
        <TabsList>
          {tabs.map(([value, label]) => (
            <TabsTrigger key={value} value={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={status}>
          {courses.isLoading ? <PageSkeleton rows={5} /> : null}
          {courses.isError ? <ErrorState message={courses.error.message} onRetry={() => courses.refetch()} /> : null}
          {courses.isSuccess && !courses.data.content.length ? <EmptyState title="No courses here" message="No course has this status right now." /> : null}
          {courses.data?.content.length ? <CourseTable courses={courses.data.content} showStatus /> : null}
          {courses.data ? <Pager page={courses.data} onPageChange={setPage} /> : null}
        </TabsContent>
      </Tabs>
    </>
  );
}

export function CourseTable({ courses, showStatus = false }: { courses: AdminCourse[]; showStatus?: boolean }) {
  return (
    <Card>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Course</TableHead>
              <TableHead>Instructor</TableHead>
              {showStatus ? <TableHead>Status</TableHead> : null}
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.map((course) => (
              <TableRow key={course.id}>
                <TableCell>
                  <div className="max-w-[44ch] min-w-0">
                    <p className="text-[15px] font-extrabold">{course.title}</p>
                    {course.subtitle ? <p className="line-clamp-2 text-[13px] text-muted-foreground">{course.subtitle}</p> : null}
                  </div>
                </TableCell>
                <TableCell>{course.instructorName ?? course.instructorEmail}</TableCell>
                {showStatus ? (
                  <TableCell>
                    <StatusBadge status={course.status} />
                  </TableCell>
                ) : null}
                <TableCell>
                  <CourseActions course={course} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
