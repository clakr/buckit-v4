import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { People } from "../src/People.ts";
import { UserId } from "../src/User.id.ts";

const everyone = [
  { userId: UserId.make("user-ana"), name: "Ana", email: "ana@example.com" },
  { userId: UserId.make("user-ben"), name: "Ben", email: "Ben@example.com" },
  { userId: UserId.make("user-cal"), name: "Cal", email: "cal@example.com" },
];

export const FakePeople = Layer.succeed(People, {
  named: (userIds) => Effect.succeed(everyone.filter(({ userId }) => userIds.includes(userId))),
});
