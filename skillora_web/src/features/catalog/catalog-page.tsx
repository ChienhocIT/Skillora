"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, SlidersHorizontal, X } from "lucide-react";

import { HeroCast, Mascot } from "@/components/art";
import { CourseCard } from "@/components/course-card";
import { EmptyState, ErrorState } from "@/components/data-state";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { Pager } from "@/components/pager";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { authApi, courseApi, emptyPage } from "@/lib/api";
import { PAGE_SIZE } from "@/lib/config";
import { formatLevel } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { Category, CourseLevel, CourseSummary } from "@/lib/types";

const levels: { label: string; value: CourseLevel | "ALL" }[] = [
  { label: "Any level", value: "ALL" },
  { label: "Beginner", value: "BEGINNER" },
  { label: "Intermediate", value: "INTERMEDIATE" },
  { label: "Advanced", value: "ADVANCED" },
  { label: "All levels", value: "ALL_LEVELS" },
];

const sortOptions = [
  { label: "Newest", value: "createdAt,desc" },
  { label: "Popular", value: "totalEnrollments,desc" },
  { label: "Rating", value: "avgRating,desc" },
  { label: "Price: Low to High", value: "price,asc" },
  { label: "Price: High to Low", value: "price,desc" },
];

type Filters = { search: string; level: string; categoryId: string; sort: string; page: number };

const emptyFilters: Filters = { search: "", level: "ALL", categoryId: "ALL", sort: "createdAt,desc", page: 0 };

function readFilters(params: URLSearchParams): Filters {
  const page = Number(params.get("page"));
  return {
    search: params.get("search") ?? emptyFilters.search,
    level: params.get("level") ?? emptyFilters.level,
    categoryId: params.get("categoryId") ?? emptyFilters.categoryId,
    sort: params.get("sort") ?? emptyFilters.sort,
    page: Number.isInteger(page) && page > 0 ? page : 0,
  };
}

function writeFilters(filters: Filters) {
  const params = new URLSearchParams();
  for (const key of ["search", "level", "categoryId", "sort", "page"] as const) {
    if (filters[key] !== emptyFilters[key]) params.set(key, String(filters[key]));
  }
  return params.toString();
}

function FilterFields({ filters, onChange }: { filters: Filters; onChange: (change: Partial<Filters>) => void }) {
  const id = React.useId();
  return (
    <>
      <div className="grid min-w-0 flex-1 gap-2">
        <Label htmlFor={`${id}-search`}>Search keywords</Label>
        <Input
          id={`${id}-search`}
          value={filters.search}
          onChange={(event) => onChange({ search: event.target.value })}
          placeholder="Search keywords..."
        />
      </div>
      <div className="grid gap-2 md:w-44">
        <Label htmlFor={`${id}-level`}>Level</Label>
        <Select value={filters.level} onValueChange={(level) => onChange({ level })}>
          <SelectTrigger id={`${id}-level`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {levels.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-2 md:w-48">
        <Label htmlFor={`${id}-sort`}>Sort by</Label>
        <Select value={filters.sort} onValueChange={(sort) => onChange({ sort })}>
          <SelectTrigger id={`${id}-sort`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sortOptions.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

function HeroSection() {
  return (
    <section
      aria-label="Discover Skillora"
      className="sticker sticker-gold sunburst flex flex-col-reverse items-center gap-2 rounded-[var(--radius-panel)] px-5 pt-7 pb-8 text-center md:flex-row md:justify-between md:gap-5 md:px-[5%] md:py-10 md:text-left"
    >
      <div className="md:w-[49%]">
        <h1 className="text-[clamp(2.05rem,9.4vw,2.75rem)] leading-[1.12] font-extrabold tracking-[-0.06em] md:text-[clamp(2.4rem,4.5vw,4rem)]">
          Skills for your <span className="brush brush-enter">next chapter.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-[36ch] text-base leading-7 text-[#423447] md:mx-0 md:mt-5 md:text-[17px]">
          Learn something new, put it into practice, and make your next move with confidence.
        </p>
        <Button asChild variant="ink" size="lg" className="group/cta mt-6 -rotate-[1.5deg]">
          <a href="#courses">
            Explore courses
            <ArrowRight aria-hidden="true" className="transition-transform duration-200 group-hover/cta:translate-x-1" />
          </a>
        </Button>
      </div>
      <HeroCast className="cast-enter w-[min(92%,21rem)] shrink-0 md:w-1/2" />
    </section>
  );
}

function CategoryChips({
  categories,
  selected,
  onSelect,
}: {
  categories: Category[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div role="group" className="flex flex-wrap gap-2.5" aria-label="Course categories">
      {[{ id: "ALL", name: "All fields" }, ...categories.map((c) => ({ id: String(c.id), name: c.name }))].map((category) => (
        <button
          key={category.id}
          type="button"
          aria-pressed={selected === category.id}
          onClick={() => onSelect(category.id)}
          className="min-h-11 rounded-full border-[1.7px] border-stroke bg-card px-4 text-[13px] font-extrabold shadow-[1px_2px_0_var(--shade)] transition-[translate,background-color] duration-150 hover:-translate-y-0.5 hover:bg-muted active:translate-y-0.5 aria-pressed:animate-stick aria-pressed:bg-gold aria-pressed:text-coal md:min-h-10"
        >
          {category.name}
        </button>
      ))}
    </div>
  );
}

function CourseGridSkeleton() {
  return (
    <div className={courseGrid} role="status" aria-label="Loading courses">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="sticker grid gap-3 p-3 pb-5">
          <Skeleton className="aspect-2/1 w-full" />
          <Skeleton className="mx-1.5 h-5 w-3/4" />
          <Skeleton className="mx-1.5 h-4 w-1/2" />
          <Skeleton className="mx-1.5 mt-3 h-6 w-2/5" />
        </div>
      ))}
    </div>
  );
}

const courseGrid = "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7";

export function CatalogPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlState = searchParams.toString();

  const [filters, setFilters] = React.useState(() => readFilters(new URLSearchParams(urlState)));
  const search = useDebounce(filters.search, 300);
  const lastInternalUrl = React.useRef(urlState);

  // The address changed outside this page (header search, category link, Back): follow it.
  React.useEffect(() => {
    if (urlState !== lastInternalUrl.current) setFilters(readFilters(new URLSearchParams(urlState)));
  }, [urlState]);

  // The person changed a filter: write it to the address.
  React.useEffect(() => {
    if (search !== filters.search) return;
    const params = writeFilters(filters);
    lastInternalUrl.current = params;
    router.replace(params ? `${pathname}?${params}` : pathname, { scroll: false });
  }, [filters, pathname, router, search]);

  const change = (update: Partial<Filters>) => setFilters((current) => ({ ...current, page: 0, ...update }));
  const clear = () => setFilters(emptyFilters);

  const { data: user } = useQuery({ queryKey: queryKeys.me, queryFn: () => authApi.me(), retry: false });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => courseApi.categories(),
  });
  const courseFilters = {
    search: search || undefined,
    level: filters.level === "ALL" ? undefined : filters.level,
    categoryId: filters.categoryId === "ALL" ? undefined : filters.categoryId,
    page: filters.page,
    size: PAGE_SIZE,
    sort: filters.sort,
  };
  const coursesQuery = useQuery({
    queryKey: queryKeys.courses(courseFilters),
    queryFn: () => courseApi.list(courseFilters),
  });

  const courses = coursesQuery.data ?? emptyPage<CourseSummary>();
  const isFiltered = writeFilters({ ...filters, search }) !== "";
  const chips: { label: string; reset: Partial<Filters> }[] = [];
  if (filters.level !== "ALL") chips.push({ label: formatLevel(filters.level), reset: { level: "ALL" } });
  const category = categoriesQuery.data?.find((item) => String(item.id) === filters.categoryId);
  if (category) chips.push({ label: category.name, reset: { categoryId: "ALL" } });
  if (search) chips.push({ label: search, reset: { search: "" } });

  return (
    <MarketplaceLayout>
      {!isFiltered ? <HeroSection /> : null}

      <section aria-label="Browse by subject" className="mt-3 grid gap-5">
        <h2 className="text-[1.75rem] leading-tight font-extrabold md:text-4xl">What will you learn next?</h2>
        {categoriesQuery.isError ? (
          <Alert>
            <AlertTitle>Categories could not be loaded.</AlertTitle>
            <AlertDescription>
              <Button size="sm" variant="outline" className="mt-2 bg-white text-coal" onClick={() => categoriesQuery.refetch()}>
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        <CategoryChips
          categories={categoriesQuery.data ?? []}
          selected={filters.categoryId}
          onSelect={(categoryId) => change({ categoryId })}
        />
      </section>

      <section id="courses" className="grid scroll-mt-28 gap-6" aria-label="Course catalog">
        <div className="hidden items-end gap-4 md:flex">
          <FilterFields filters={filters} onChange={change} />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="mr-auto">
            <h3 className="text-xl font-extrabold [overflow-wrap:anywhere]">{search ? `Results for "${search}"` : "All courses"}</h3>
            <p className="text-sm text-muted-foreground" role="status">
              {coursesQuery.isSuccess
                ? `${courses.totalElements.toLocaleString("en-US")} ${courses.totalElements === 1 ? "course" : "courses"}`
                : "Finding courses..."}
            </p>
          </div>
          {chips.map((chip) => (
            <Button
              key={chip.label}
              variant="secondary"
              size="sm"
              className="max-w-full rounded-full"
              aria-label={`Remove ${chip.label} filter`}
              onClick={() => change(chip.reset)}
            >
              <span className="truncate">{chip.label}</span>
              <X aria-hidden="true" />
            </Button>
          ))}
          {isFiltered && courses.content.length ? (
            <Button variant="link" size="sm" className="px-1" onClick={clear}>
              Clear all filters
            </Button>
          ) : null}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" className="md:hidden">
                <SlidersHorizontal aria-hidden="true" /> Filters
              </Button>
            </SheetTrigger>
            <SheetContent className="w-[min(21rem,calc(100vw-2rem))]">
              <SheetHeader>
                <SheetTitle>Filters</SheetTitle>
                <SheetDescription>Find a course that fits your goals.</SheetDescription>
              </SheetHeader>
              <div className="grid gap-5">
                <FilterFields filters={filters} onChange={change} />
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {coursesQuery.isLoading ? <CourseGridSkeleton /> : null}
        {coursesQuery.isError ? (
          <ErrorState message={(coursesQuery.error as Error).message} onRetry={() => coursesQuery.refetch()} />
        ) : null}
        {coursesQuery.isSuccess && !courses.content.length ? (
          <EmptyState
            title="No courses found"
            message="Try a different keyword or clear your filters to explore more courses."
            action={
              <Button variant="outline" onClick={clear}>
                Clear all filters
              </Button>
            }
          />
        ) : null}
        {courses.content.length > 0 ? (
          <div>
            <div className={courseGrid}>
              {courses.content.map((course, index) => (
                <CourseCard key={course.id} course={course} priority={index < 3} />
              ))}
            </div>
            <Pager
              page={courses}
              onPageChange={(page) => {
                setFilters((current) => ({ ...current, page }));
                document.getElementById("courses")?.scrollIntoView();
              }}
            />
          </div>
        ) : null}
      </section>

      {!user || user.roles.includes("INSTRUCTOR") ? (
        <section className="sticker sticker-lilac mt-6 flex flex-wrap items-center gap-x-6 gap-y-4 p-5 md:px-7">
          <Mascot who="owl" className="w-20 md:w-24" />
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="text-xl font-extrabold md:text-2xl">Share what you know</h2>
            <p className="mt-1 text-sm leading-6 text-[#4a415f]">Turn your experience into a course and help someone take their next step.</p>
          </div>
          <Button asChild className="max-sm:w-full">
            <Link href={user ? "/instructor" : "/register"}>
              Start teaching <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </section>
      ) : null}
    </MarketplaceLayout>
  );
}
