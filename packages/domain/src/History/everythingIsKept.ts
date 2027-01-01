import type * as Domain from "@alchemy.run/domain";
import type { recording } from "../Buckit.model.ts";
import type { recordedEvents } from "./recordedEvents.ts";

type TagOf<Event> = Event extends { readonly _tag: infer Tag } ? Tag : never;
type Kept = typeof recordedEvents;

/** What is recorded but left out of the history: a kind of thing, or one of its events. */
type Missing<Recorded = (typeof recording)[number]> = Recorded extends Domain.Aggregate.Any
  ? Recorded["aggregateName"] extends keyof Kept
    ? Exclude<
        TagOf<Domain.Aggregate.EventOf<Recorded>>,
        InstanceType<Kept[Recorded["aggregateName"]][number]>["_tag"]
      >
    : Recorded["aggregateName"]
  : "not a thing that records";

/** Fails the type check, naming what is missing, when a backup would leave something out. */
export const everythingIsKept: [Missing] extends [never] ? true : Missing = true;
