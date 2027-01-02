import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";
import { Bucket } from "./Bucket/Bucket.aggregate.ts";
import { CanUsePurpose } from "./CanUsePurpose.context.ts";
import { CurrentUser } from "./CurrentUser.context.ts";
import { Goal } from "./Goal/Goal.aggregate.ts";
import { purposeFields } from "./Purpose.ts";
import { isOn } from "./Sharing/members.ts";

/** For a command that takes money out for a bucket or goal. It comes after `Session`. */
export class PurposeAccess extends RpcMiddleware.Service<
  PurposeAccess,
  { provides: CanUsePurpose; requires: CurrentUser }
>()("Buckit/PurposeAccess") {}

const Names = Schema.Struct(purposeFields);
/** Money for a debt names it with the account it goes through. */
const requested = Schema.decodeUnknownOption(
  Schema.Struct({
    input: Schema.Struct({ ...purposeFields, account: Schema.optionalKey(Names) }),
  }),
);

export const PurposeAccessLive = Layer.effect(
  PurposeAccess,
  Effect.gen(function* () {
    const buckets = yield* Bucket;
    const goals = yield* Goal;
    return Effect.fn(function* (effect, { payload }) {
      const userId = yield* CurrentUser;
      const request = Option.getOrUndefined(requested(payload));
      if (request === undefined) return yield* Effect.provideService(effect, CanUsePurpose, false);
      const { bucketId, goalId } = { ...request.input, ...request.input.account };
      const states = [
        ...(bucketId === undefined ? [] : [yield* buckets.get(bucketId)]),
        ...(goalId === undefined ? [] : [yield* goals.get(goalId)]),
      ];
      const canUse = states.every((state) => state._tag !== "Uncreated" && isOn(state, userId));
      return yield* Effect.provideService(effect, CanUsePurpose, canUse);
    });
  }),
);
