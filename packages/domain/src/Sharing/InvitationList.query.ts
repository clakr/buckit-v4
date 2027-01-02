import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CurrentUser } from "../CurrentUser.context.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { Invitations } from "./Invitations.view.ts";
import { pendingInvitations, ShownInvitation } from "./pendingInvitations.ts";
import { usableViews } from "./reader.ts";

export class InvitationList extends Domain.Query(
  "InvitationList",
  {
    middleware: [Session],
    input: {},
    success: Schema.Array(ShownInvitation),
    waitsFor: [Invitations, ...usableViews, ...histories],
  },
  {
    description:
      "The invitations to other people's accounts, buckets and goals that wait for the user's answer, each with its name and its owner.",
  },
) {}

export const InvitationListLive = InvitationList.toLayer(
  Effect.gen(function* () {
    const pending = yield* pendingInvitations;
    return Effect.fn(function* () {
      return yield* pending(yield* CurrentUser);
    });
  }),
);
