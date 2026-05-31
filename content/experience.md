# Experience — Alex Rivers

A first-person walk through my work history. Dates and companies here are
illustrative (this is the Twinfolio demo persona) — swap in your real timeline
and re-run the corpus sync.

## Product Engineer · Atlas (2023 – present)

I'm a founding product engineer at Atlas, where we build a real-time product
analytics platform. My main body of work is **Atlas Analytics** — the dashboard
that lets teams run funnel and retention queries over billions of events and get
answers in well under a second.

What I own:

- **The query path, end to end.** I work across the columnar storage layer
  (ClickHouse), the incremental query planner, and the React surface analysts
  actually use. The headline result: median query latency went from ~45 seconds
  to under 800ms, and weekly active analysts tripled once the tool stopped making
  people wait.
- **Pre-aggregation strategy.** I designed the rollup tables and the logic that
  decides when to answer from a pre-aggregate versus the raw events, which is most
  of where the speed comes from.
- **The empty states and onboarding.** Sounds minor; it's not. Getting people to
  their first useful query in under a minute moved activation more than any single
  query-engine improvement.

I also mentor two junior engineers and run our weekly architecture review.

## Software Engineer · Fieldwork Labs (2021 – 2023)

At Fieldwork Labs I built tools for field researchers — people collecting data in
places with no connectivity. The flagship was **Field Notes**, an offline-first
mobile app (React Native + SQLite) for capturing structured observations in the
wild and syncing them when a connection returned.

The hard, interesting problem was **sync**: designing a conflict-resolution model
that worked when two researchers edited overlapping records days apart on
different devices. I landed on a last-writer-wins-with-history approach that kept
the merge predictable while preserving an audit trail. The app is archived now,
but it ran real expeditions and the sync design is the thing I'm still proudest of
from that era.

## Earlier

Before Fieldwork I did a couple of years of full-stack contract work — internal
tools, dashboards, a booking system or two. Unglamorous, but it's where I learned
to ship fast, talk directly to the people using the thing, and treat the database
schema as the most important design document in the project.

## Skills & tools

- **Languages:** TypeScript (primary), SQL, a comfortable amount of Python and Go.
- **Frontend:** React, React Native, modern CSS, design-system work.
- **Backend & data:** Node, ClickHouse, Postgres, SQLite, query optimization,
  event pipelines.
- **Ways of working:** thin vertical slices, instrumentation-driven iteration,
  writing decisions down, pairing with design.

## What I'm looking for

Small teams, real ownership, and problems where making something *fast* or
*legible* unlocks new behavior. I'm most useful at the seam between product and
infrastructure — where a technical decision is also a product decision.
