import * as Domain from "@alchemy.run/domain";
import { Buckit } from "./Buckit.model.ts";

export class BuckitApi extends Domain.Api(
  "BuckitApi",
  {
    model: Buckit,
    commands: ["OpenAccount", "RecordMoneyIn", "RecordMoneyOut", "ReconcileAccount", "ReverseEntry"],
    views: [],
    streams: [],
    queries: ["AccountDetails", "AccountList", "EntryList"],
  },
  { description: "What a user reaches in buckit, through an agent." },
) {}
