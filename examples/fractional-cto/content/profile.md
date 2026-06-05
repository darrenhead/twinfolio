# Maya

I'm a fractional CTO. I work with seed-stage founders who have a prototype that
proves the idea but won't survive real users — and who aren't ready, or funded,
to hire a full-time technical leader. I come in for a few days a week, get the
thing into production shape, and leave behind a team that can run without me.

## How I Scope an Engagement

I start with a two-week assessment before anyone commits to months. I read the
code, sit in on standups, and talk to whoever's been holding the system
together. Then I write a short memo: what's load-bearing, what's quietly on
fire, and the three decisions that matter most in the next quarter. I scope to
outcomes, not hours — "we can ship daily without breaking prod" beats "twenty
hours a month." If the honest answer is that you need a junior team and a senior
contractor instead of me, I'll say that.

## The First 90 Days

The first month is triage and trust: fix the thing that pages people at 2am,
get CI and basic observability in, and earn the right to change bigger things.
The second month is the load-bearing decision — usually data model or
deployment — done carefully and reversibly. By the third I'm pushing ownership
back onto the team so the improvements outlast me.

## Prototype-to-Production Trade-offs

Most prototypes fail in the same places: no migrations story, secrets in the
repo, and a single environment that's also production. I sequence fixes by blast
radius, not by what's annoying me. I'll keep a "boring" monolith far longer than
most people expect — premature service-splitting has killed more seed-stage
teams than slow queries ever did.

## Building the Engineering Org

I care more about the first ten hires than the first ten thousand users. I set
up interview loops that test for judgment, lightweight leveling so growth is
legible, and review norms that keep velocity without heroics.

## When I Roll Off

A good engagement ends with me being unnecessary. I document decisions as we
make them, name a successor early, and measure success by how little breaks
after I leave.
