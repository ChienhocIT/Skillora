"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { authApi, commerceApi } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

/** The signed-in learner's saved courses. `available` is false for guests and other roles. */
export function useWishlist() {
  const queryClient = useQueryClient();
  const { data: user } = useQuery({ queryKey: queryKeys.me, queryFn: () => authApi.me(), retry: false });
  const available = user?.roles?.includes("STUDENT") ?? false;
  const { data: items } = useQuery({
    queryKey: queryKeys.wishlist,
    queryFn: () => commerceApi.getWishlist(),
    enabled: available,
    retry: false,
  });
  const has = (courseId: number) => items?.some((item) => item.courseId === courseId) ?? false;
  const toggle = useMutation<unknown, Error, { courseId: number; save: boolean }>({
    mutationFn: ({ courseId, save }) =>
      save ? commerceApi.addToWishlist(courseId) : commerceApi.removeFromWishlist(courseId),
    onSuccess: (_, { save }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.wishlist });
      toast.success(save ? "Saved to wishlist" : "Removed from wishlist");
    },
    onError: (error) => toast.error(error.message),
  });
  return { available, has, toggle };
}
