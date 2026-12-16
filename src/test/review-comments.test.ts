import { describe, expect, it } from "vitest";

import { buildCommentTree, type ReviewCommentRow } from "@/lib/reviews";

function makeComment(overrides: Partial<ReviewCommentRow> & { id: string }): ReviewCommentRow {
  return {
    review_id: "rev-1",
    user_id: "user-1",
    parent_id: null,
    body: "Great review!",
    created_at: "2026-12-16T00:00:00Z",
    profiles: { username: "listener", display_name: "Listener", avatar_url: null },
    ...overrides,
  };
}

describe("buildCommentTree", () => {
  it("groups nested replies under their parent comment", () => {
    const c1 = makeComment({ id: "c1", body: "Top level 1" });
    const c2 = makeComment({ id: "c2", body: "Top level 2" });
    const r1 = makeComment({ id: "r1", parent_id: "c1", body: "Reply to c1" });
    const r2 = makeComment({ id: "r2", parent_id: "r1", body: "Reply to r1" });

    const tree = buildCommentTree([c1, c2, r1, r2]);

    expect(tree).toHaveLength(2);
    expect(tree[0]?.id).toBe("c1");
    expect(tree[0]?.replies).toHaveLength(1);
    expect(tree[0]?.replies[0]?.id).toBe("r1");
    expect(tree[0]?.replies[0]?.replies).toHaveLength(1);
    expect(tree[0]?.replies[0]?.replies[0]?.id).toBe("r2");
    expect(tree[1]?.id).toBe("c2");
  });

  it("promotes orphan comments to top level if parent is missing", () => {
    const orphan = makeComment({ id: "orphan", parent_id: "missing-parent", body: "Orphan reply" });
    const tree = buildCommentTree([orphan]);

    expect(tree).toHaveLength(1);
    expect(tree[0]?.id).toBe("orphan");
  });
});
