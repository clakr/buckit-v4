import * as Domain from "@alchemy.run/domain";
import { Buckit } from "./Buckit.model.ts";

export class BuckitApi extends Domain.Api(
  "BuckitApi",
  {
    model: Buckit,
    commands: [
      "OpenAccount",
      "RecordMoneyIn",
      "RecordMoneyOut",
      "TransferMoney",
      "ReconcileAccount",
      "ReverseEntry",
      "ReverseTransfer",
      "CreateBucket",
      "EarmarkMoney",
      "ReleaseEarmark",
      "MoveEarmark",
    ],
    views: [],
    streams: [],
    queries: ["AccountDetails", "AccountList", "EntryList", "BucketDetails", "BucketList"],
  },
  { description: "What a user reaches in buckit, through an agent." },
) {}
