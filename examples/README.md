# Example owners

A small gallery of **fictional** example owners for Twinfolio. They exist so a
fresh clone can start from the persona closest to you instead of from the default
([Dr. Lena Hoffmann](../twinfolio.json), a cognitive-science professor) — and so
the project can *show* its range without the product becoming many products.

They're all the same one engine wearing different costumes: **a person whose value
is their thinking, made askable.** Consultants answer prospects; professors answer
students; PMs answer their team; authors answer readers.

| Folder | Owner | Who their twin answers |
| --- | --- | --- |
| [`product-manager`](product-manager) | Jordan Mensah — Senior PM | teammates & stakeholders asking *why we decided X* |
| [`fractional-cto`](fractional-cto) | Maya Okonkwo — Fractional CTO | prospects asking about her approach |
| [`indie-founder`](indie-founder) | Theo Lindqvist — Indie SaaS founder | users & would-be founders |
| [`author`](author) | Sofia Marchetti — Author | readers uncovering the themes behind her book |
| [`designer`](designer) | Diego Salas — Brand & motion designer | prospects asking about his process & taste |

Each folder is a complete starting point: a `twinfolio.json` and a
`content/profile.md`.

## Use one

The easiest way is the **`/setup-twin`** skill — it offers to start from any of
these. To do it by hand, copy a folder's files to the repo root:

```bash
cp examples/<slug>/twinfolio.json twinfolio.json
cp examples/<slug>/content/profile.md content/profile.md
rm -f content/project-predictive-mind.md   # drop the default professor's extra doc
```

Then `npm run dev` and you're that persona. Replace the persona and the
`content/` corpus with your own — or just run the self-interview and let your twin
build the corpus for you.

> These are deliberately fictional. Any resemblance to a real person is coincidental.
