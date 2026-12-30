import * as Domain from "@alchemy.run/domain";
import { Buckit } from "./Buckit.model.ts";

export class BuckitApi extends Domain.Api(
  "BuckitApi",
  {
    model: Buckit,
    commands: ["OpenAccount"],
    views: [],
    streams: [],
    queries: ["AccountDetails", "AccountList"],
  },
  { description: "What a user reaches in buckit, through an agent." },
) {}
