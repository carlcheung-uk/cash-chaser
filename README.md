# Cash Chaser

[Play the game](https://carlcheung-uk.github.io/cash-chaser/)

A browser game about a month in credit control. You play the credit controller at **Kestrel & Wold Trading**, a fictional house. The customers, invoices, and staff are fictional too.

For each overdue account, read the tell and pick the move before the cash-flow bar runs out:

- Friendly reminder
- Send statement
- Phone call
- Offer payment plan
- Put account on hold
- Escalate to collections

The right move brings cash in. The wrong one wastes time or loses the customer. Debt ages through 30, 60 and 90+ day buckets, and anything left too long in 90+ becomes bad debt.

Three stages get faster: a normal month, Month End, and Year End. String the right moves together for a combo. At x2, **Automate statements** sends the whole batch in one sweep.

The end report shows cash collected, debtor days (DSO), customers kept, a grade, and the local high score.

## Play

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test
npm run build
```

`npm test` covers scoring, debtor move outcomes, ageing, and the DSO calculation.

## GitHub Pages

The Vite `base` is `./`, so the built files work at a project URL such as `https://carlcheung-uk.github.io/cash-chaser/`.

`.github/workflows/pages.yml` runs the tests, builds `dist`, and deploys GitHub Pages from the `main` branch.

## Credit

Built by Carl Cheung, based on real credit control and automation work.
