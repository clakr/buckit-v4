# Issue tracker: noteit

Specs and tickets for this repo live as tasks in the **Buckit** project in noteit. Don't use GitHub Issues.

Use noteit's MCP tools. Without them, use the `noteit` CLI. Read noteit's own guide first (the `Guide` call): it is the authority on arguments, ids, retries and sources. If neither is available, stop and say so.

This repo is public and noteit is private. Never put noteit user, space or source ids in the repo.

## Conventions

- **Find the project**: `ListProjects`, then the one named Buckit.
- **Create a ticket**: `CreateTask`. The first line of the description is its triage role: see `triage-labels.md`.
- **Read a ticket**: `TaskContext`. It takes the full id or its first 8 characters.
- **List tickets**: `ProjectOutline` with `leaveOutCompleted: true`.
- **Make a ticket part of a spec**: create it with the spec's task as `parentId`.
- **Blocking**: `AddBlocker`. A subtask can't be blocked by its parent.
- **Find work that can start**: `ReadyTasks`, then keep those whose role is `ready-for-agent`.
- **Comment**: `AddNote`.
- **Claim**: `StartTask`, before any other work.
- **Close**: `CompleteTask` with an `outcome`. Then check `parentReady` in the reply.
- **Sections**: for categories only, never for status.

A spec is one top-level task. Its tickets are its subtasks.

## When a skill says "publish to the issue tracker"

Create a task in the Buckit project.

## When a skill says "fetch the relevant ticket"

Read it with `TaskContext`.

## Pull requests

Pull requests are not a request surface.
