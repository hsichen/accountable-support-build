# Accountable Support

The starting point for the optional Claude Code Projects lesson at the end of Week 2 Day 4. Accountable Support is a ticket system for the support team behind [Accountable](https://github.com/ed-donner/accountable).

Make your own copy with **Use this template** rather than a fork. The steps are in [course/instructions.md](course/instructions.md).

## Running the app

You need two things installed first:

- **Node.js 24 or later**, from [nodejs.org](https://nodejs.org)
- **uv**, which runs the Python backend and installs Python for you:
  - Mac or Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`
  - Windows: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`

Open a new terminal in this folder and run:

```
npm run dev
```

The first run downloads what it needs, which can take a few minutes. When it says Support is ready, open http://localhost:5180. Press Ctrl+C in the terminal to stop it. Your changes are kept for next time, in `backend/data/support.db`.

### What it does so far

- **Tickets**: the landing page lists every ticket. You can search subjects and customers, filter by status, priority, customer and assignee, sort by any column and add a new ticket.
- **A ticket's page**: click a ticket to see its conversation, oldest first, with internal notes and every change of status, priority or assignee. You can add a reply, an internal note or the customer's answer, and change the status, priority or assignee. No email is sent.
- **Knowledge base**: help articles, with a search and categories. You can write a new article, edit one, and see the tickets it's linked to. From a ticket's page you can search the articles and link them to it.
- **SLA targets**: the list shows the time left to first reply to each ticket and to solve it, based on its priority. Tickets close to a target are marked, tickets past one are flagged as breached, and "Breached only" shows just those. Sort by Targets to put the most overdue at the top. A ticket's page shows its targets too.
- **Customer satisfaction**: the ticket list and the ticket's page show the customer's rating and comment. A solved ticket's page has the link where the customer gives them, at `/satisfaction/` followed by the ticket's number, such as http://localhost:5180/satisfaction/1001.
- **Dashboard**: charts for the past 14 weeks show ticket volume, the median time to first reply and to solve for each priority, SLA breaches and the satisfaction score. Any chart can be shown as a table.

It starts with sample data: about 150 tickets from the past three months, dated relative to the day you first run it.

### Other commands

- `npm run seed` resets everything to the sample data, after asking
- `npm test` runs all the tests, and needs Google Chrome
- `npm run check:quick` runs the type checks and the unit tests, without the end-to-end tests
