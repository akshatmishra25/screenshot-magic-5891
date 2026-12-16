import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fetchFollowList } from "@/lib/follows";

export function FollowListDialog({
  profileId,
  profileName,
  kind,
  open,
  onOpenChange,
}: {
  profileId: string;
  profileName: string;
  kind: "followers" | "following";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const listQuery = useQuery({
    queryKey: ["follow-list", profileId, kind],
    queryFn: () => fetchFollowList(profileId, kind),
    enabled: open,
  });

  const title = kind === "followers" ? "Followers" : "Following";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[80vh] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border px-5 py-4 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Users className="h-4 w-4 text-primary" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {kind === "followers" ? `People following ${profileName}` : `People ${profileName} follows`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {listQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : listQuery.isError ? (
            <p className="text-sm text-destructive">Could not load {title.toLowerCase()}.</p>
          ) : (listQuery.data?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">
              {kind === "followers" ? "No followers yet." : "Not following anyone yet."}
            </p>
          ) : (
            <ul className="space-y-3">
              {listQuery.data?.map((person) => {
                const displayName = person.display_name || person.username;
                return (
                  <li key={person.id}>
                    <Link
                      to="/u/$username"
                      params={{ username: person.username }}
                      onClick={() => onOpenChange(false)}
                      className="flex items-center gap-3 rounded-lg p-1.5 transition-colors hover:bg-elevated"
                    >
                      {person.avatar_url ? (
                        <img
                          src={person.avatar_url}
                          alt={displayName}
                          className="h-10 w-10 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-elevated text-sm font-bold">
                          {displayName[0]?.toUpperCase() || "L"}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-foreground">{displayName}</p>
                        <p className="truncate text-xs text-muted-foreground">@{person.username}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
