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
      "SetHomeCurrencies",
      "SetTimeZone",
    ],
    views: [],
    streams: [],
    queries: [
      "AccountDetails",
      "AccountList",
      "EntryList",
      "ActivityLog",
      "BucketDetails",
      "BucketList",
      "Overview",
      "SettingsDetails",
    ],
  },
  { description: "What a user reaches in buckit, through an agent." },
) {}
