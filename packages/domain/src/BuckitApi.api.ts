import * as Domain from "@alchemy.run/domain";
import { Buckit } from "./Buckit.model.ts";

export class BuckitApi extends Domain.Api(
  "BuckitApi",
  {
    model: Buckit,
    commands: [
      "OpenAccount",
      "RenameAccount",
      "CloseAccount",
      "RecordMoneyIn",
      "RecordMoneyOut",
      "TransferMoney",
      "ReconcileAccount",
      "ReverseEntry",
      "ReverseTransfer",
      "CreateBucket",
      "RenameBucket",
      "CloseBucket",
      "EarmarkMoney",
      "ReleaseEarmark",
      "MoveEarmark",
    ],
    views: [],
    streams: [],
    queries: [
      "AccountDetails",
      "AccountList",
      "EntryList",
      "BucketDetails",
      "BucketList",
      "Overview",
    ],
  },
  { description: "What a user reaches in buckit, through an agent." },
) {}
