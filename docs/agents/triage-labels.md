# Triage labels

noteit has no labels. A task's triage role is the first line of its description, written exactly like this:

```
Triage: ready-for-agent
```

A task has one role at a time. Change it with `ReplaceInDescription`.

| Role in the skills | First line of the description | Also do this in noteit                                 | Meaning                                    |
| ------------------ | ----------------------------- | ------------------------------------------------------ | ------------------------------------------ |
| `needs-triage`     | `Triage: needs-triage`        | Nothing                                                | The maintainer needs to evaluate it        |
| `needs-info`       | `Triage: needs-info`          | `AddWaitingOn` with what is missing                    | Waiting for more information               |
| `ready-for-agent`  | `Triage: ready-for-agent`     | Nothing                                                | Fully specified, an agent can pick it up   |
| `ready-for-human`  | `Triage: ready-for-human`     | Nothing                                                | A person has to do it                      |
| `wontfix`          | `Triage: wontfix`             | `CompleteTask` with `resolution: notPlanned`, after the line is changed | Won't be done             |

A task with no such line counts as `needs-triage`. noteit's own "untriaged" only means that no priority is set.
