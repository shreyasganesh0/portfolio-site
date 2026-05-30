---
repo: scylladb/scylladb
pr: 26920
title: 'alternator: avoid duplicate parsing in put_item LWT shard bounce'
state: closed
additions: 58
deletions: 11
files: 2
createdAt: 2025-11-09
closedAt: 2025-11-14
url: https://github.com/scylladb/scylladb/pull/26920
one_liner: Eliminated duplicate JSON parsing during put_item LWT shard bounces in the alternator (DynamoDB-compatible) codepath. Closes upstream issue #13254.
---
