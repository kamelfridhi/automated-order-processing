# Automated Order Processing

Proof of concept for Handels GmbH. Order emails are classified, checked for duplicates, extracted, validated, and handed to an ERP. A signed-in user sees every order, its status, and a few figures, and can correct an order the automatic steps could not finish.

## Solution and architecture

![Order intake, from the email to the dashboard](prozessdiagramm.png)

The process runs in one SvelteKit application. There is no second service. A new email enters through `POST /api/orders/intake`, which stands in for the mailbox, or through **New mock order** on the dashboard. Both call the same pipeline.

1. The order is stored with status **New**.
2. The text is classified. A newsletter becomes **Irrelevant**.
3. The same sender, the same subject, and the same body become **Duplicate**. Reply and forward prefixes are ignored.
4. Labelled lines are read into customer, article number, quantity, delivery date, and address. If nothing can be read, the status becomes **Needs review**.
5. Those five fields are checked. A missing or invalid value also becomes **Needs review**.
6. A valid order is submitted to a mock ERP. A business rejection is not retried. A timeout is retried up to three times. Success sets **Transferred**. Failure sets **Needs review**.

The dashboard lists the orders and shows three figures: orders today, orders waiting for review, and the error rate. The error rate is the share of orders currently in **Needs review**. Opening an order shows the original email, the fields, the path that order took, and the history of changes. The reviewer corrects the fields, records whether the extraction was wrong, and sends the order to the ERP again. When all nine sample emails are in the list, **Reset samples** deletes them so the same cases can be run again.

Supabase stores the tables `orders` and `order_events`. A signed-in user can read orders and update them. Creating an order and resetting the list use the service role, because the mailbox is not a logged-in person and the anon key must not be able to write. The tables and the policies are in `supabase/migrations/20261126210000_create_orders.sql`.

The running application does the classification, the duplicate check, the validation, the status changes, the review, the history, the dashboard, sign-in, and the database.

The mailbox, the extraction, and the ERP are simulated. The scan on the Klein Werkzeuge sample is shown to the reviewer and is not parsed.

A production system still needs the real mailbox, a real extraction model, the real ERP, company sign-in, and roles. The open questions are in `fragenkatalog.md`.

## Technical concept

For a production version I would keep the same split and replace the simulated edges.

SvelteKit stays the application: the dashboard, the review screen, and the processing steps. The extractor and the ERP client are already separate functions, so the screens do not change when those two are replaced.

Microsoft Graph on a shared mailbox, called from an Azure Function or a Logic App, replaces `POST /api/orders/intake`. The function stores the mail and runs the same pipeline.

Microsoft Foundry replaces the labelled-line reader. A classifier decides whether the mail is an order. An extraction model then reads the body and the PDF attachments. A low-confidence result still ends in **Needs review**, which is the path already in the diagram.

Supabase is the store for this proof of concept because Postgres, Auth, and row-level security are one project, and that is the option the task recommends. If the data has to live in the customer's Azure tenant, the same tables move to Azure Database for PostgreSQL. Only the repository implementation changes.

The ERP client already has the three outcomes the process needs: accepted, rejected, and temporarily unavailable. The production client calls the interface the ERP actually offers, whether that is REST, OData, or a file import.

## Run it locally

Node.js 22.17 or newer.

```bash
npm install
```

Copy `.env.example` to `.env` and fill in:

- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

The service role key bypasses row-level security. It stays in `.env` and is not committed.

In the Supabase SQL editor, run `supabase/migrations/20261126210000_create_orders.sql`.

In Supabase Authentication, create a user and confirm the email. The app signs in with email and password.

```bash
npm run dev
```

Open http://localhost:5173 and sign in. **New mock order** runs one of the nine sample emails. Each sample is used once. **Reset samples** appears when all nine are in the list.

`npm test` runs the pipeline tests.

## Assumptions

One email is one order with one article. The task describes a single set of fields. Several lines on one order would need a different review screen.

Names in the database and in the interface are English (`orders`, `needs_review`, `transferred`). The statuses cover the same situations as the German examples in the task.

A duplicate is the same sender, the same subject, and the same body. The check runs before extraction, so the second copy is not sent to the ERP.

Customer, article number, quantity, delivery date, and address are all required. An article number looks like `AB-1234`. The quantity is a whole number from 1 to 10000. The delivery date is today or later, using Europe/Berlin. These rules are placeholders until Handels GmbH confirms the real ones.

In the mock ERP, an article that starts with `DIS-` is rejected as discontinued and is not retried. An article that starts with `TMO-` fails once with a timeout and is accepted on the next attempt. If the ERP stays unavailable, the order goes to review after three attempts.

Any signed-in user may review an order. The task leaves roles open, so this proof of concept does not invent teams.

The intake route is public. It represents the mailbox, which does not have a user session. Every page of the app requires a signed-in user.

## Outlook

**Deploying to Azure.** The app is a Node server. I would run it on Azure Container Apps, in the customer's tenant. The three environment variables become secrets of that service. Supabase can stay as the database. If the customer wants the data in the same tenant, the tables move to Azure Database for PostgreSQL and the repository is the only code that changes.

**CI/CD.** A GitHub Actions workflow on each push to `main` runs `npm test`, `npm run check`, and `npm run build`. A green build deploys to Azure. The same checks run on a pull request and do not deploy. The SQL migration is applied by the workflow to the target database, not by hand.

**Microsoft Foundry.** The Azure Function that receives a mail sends the body and the attachments to a Foundry classifier. The classes are the ones this process already uses: an order, or not an order. An order then goes to an extraction model, which returns the five fields. If the mail is not an order, the status is **Irrelevant**. If a field is missing or the model is unsure, the status is **Needs review** and the person sees the original mail, as they do here. The validator and the ERP client stay. The classifier and the extractor are what get replaced.

## Reflection

I wrote the questions and the process diagram before the screens. That kept the prototype to one chain with a visible branch for each case: irrelevant, duplicate, unreadable, invalid, rejected by the ERP, retried after a timeout, and transferred. The review page could then use data the pipeline had already stored, instead of inventing a second workflow.

The difficult line was between a step that really runs and a step that only pretends to. A scanned PDF cannot be read with a few string checks, so the reviewer sees the file and types the fields. The ERP mock makes the same distinction: a discontinued article is not retried, a timeout is.

On a customer project I would not lock the validation rules this early. The article pattern, the quantity limit, and the duplicate rule are explicit assumptions, and I would check them against a few real orders and the ERP's own error messages before treating them as the process.
