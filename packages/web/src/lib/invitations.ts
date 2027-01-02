import type { ShownInvitation } from "@buckit/domain/Sharing/pendingInvitations";
import { queryOptions } from "@tanstack/react-query";
import { read } from "@/lib/read";

type InvitationFields = typeof ShownInvitation.Type;
/** Named, so that a page's type can refer to it without the domain's own types. */
export interface Invitation extends InvitationFields {}

export const invitationsQuery = queryOptions({
  queryKey: ["invitations"],
  queryFn: (): Promise<ReadonlyArray<Invitation>> => read("/api/invitations"),
});

/** What kind of thing it is for, as a word. */
export const invitedKind = ({ accountId, bucketId }: Invitation) => {
  if (accountId !== undefined) return "account";
  return bucketId === undefined ? "goal" : "bucket";
};

export const answerInvitation = async ({
  invitation: { accountId, bucketId, goalId },
  accept,
}: {
  readonly invitation: Invitation;
  readonly accept: boolean;
}) => {
  const response = await fetch("/api/invitations/answer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ requestId: crypto.randomUUID(), accountId, bucketId, goalId, accept }),
  });
  if (!response.ok) throw new Error(`The answer was refused with ${response.status}`);
};
