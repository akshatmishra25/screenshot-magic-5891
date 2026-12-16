import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { toggleReviewLike } from "@/lib/reviews";

/**
 * Shared optimistic like state and mutation handler for review cards and list items.
 */
export function useReviewLike({
  reviewId,
  initialLiked,
  initialCount,
}: {
  reviewId: string;
  initialLiked: boolean;
  initialCount: number;
}) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const queryClient = useQueryClient();
  const [optimisticLike, setOptimisticLike] = useState<{ liked: boolean; count: number } | null>(null);

  useEffect(() => {
    setOptimisticLike(null);
  }, [initialLiked, initialCount]);

  const liked = optimisticLike ? optimisticLike.liked : initialLiked;
  const likeCount = optimisticLike ? optimisticLike.count : initialCount;

  const likeMutation = useMutation({
    mutationFn: async (currentlyLiked: boolean) => {
      if (!userId) throw new Error("Sign in to like reviews");
      return toggleReviewLike({
        reviewId,
        userId,
        currentlyLiked,
      });
    },
    onMutate: (currentlyLiked) => {
      const nextLiked = !currentlyLiked;
      const baseCount = optimisticLike ? optimisticLike.count : initialCount;
      setOptimisticLike({
        liked: nextLiked,
        count: Math.max(0, baseCount + (nextLiked ? 1 : -1)),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: Error) => {
      setOptimisticLike(null);
      toast.error(err.message || "Could not update like");
    },
  });

  const handleLikeClick = () => {
    if (!userId) {
      toast.message("Sign in to like reviews");
      return;
    }
    if (likeMutation.isPending) return;
    likeMutation.mutate(liked);
  };

  return {
    liked,
    likeCount,
    handleLikeClick,
  };
}
