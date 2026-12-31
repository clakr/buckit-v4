# Triage labels

A ticket's triage role is a noteit label in the project's `Triage` group. A task can have one label from a group at a time, so `AddLabel` with a new role replaces the old one.

| Role              | Also do this in noteit                                                       | Meaning                                  |
| ----------------- | ---------------------------------------------------------------------------- | ---------------------------------------- |
| `needs-triage`    | Nothing                                                                      | The maintainer needs to evaluate it      |
| `needs-info`      | `AddWaitingOn` with what is missing                                          | Waiting for more information             |
| `ready-for-agent` | Nothing                                                                      | Fully specified, an agent can pick it up |
| `ready-for-human` | Nothing                                                                      | A person has to do it                    |
| `wontfix`         | `CompleteTask` with `resolution: notPlanned`, after the label has been added | Won't be done                            |

- Only tickets get a role, not specs. A ticket with none counts as `needs-triage`.
- Add `ready-for-agent` only when the user says so. If the ticket's scope changes, check with the user again.
- noteit's own "untriaged" only means that no priority is set.
