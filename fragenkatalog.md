# Questions for the Customer

## 1. Email Intake

1. Which mailing system do you use (Microsoft 365 / Exchange Online, on-premises Exchange, Gmail, other)?
2. Do orders arrive in one shared mailbox or in the personal mailboxes of several employees?
3. May we access the mailbox with a technical account or an app registration, and who can approve that?
4. Should mails be processed in near real time or in regular batches?
5. What should happen to a mail after processing (stay in the inbox, be moved to a folder, be flagged)?
6. Do the mailboxes also receive mails that are not orders (inquiries, complaints, invoices, newsletters, spam)? Roughly what share?

## 2. Data Formats and Content

1. In what form do orders arrive: PDF attachment, text in the mail body, Excel or CSV, scans or images, or a mix? What is the share of each?
2. Is the data structured (fixed templates or forms) or unstructured (free text, a different layout per customer)?
3. Are PDFs text-based or scanned, and is OCR required?
4. Which languages occur in orders?
5. Which fields are mandatory for an order, and which are optional (customer name, customer number, article number, quantity, delivery date, delivery address, order reference)?
6. Can one mail contain several orders, or one order with several items? How often does this happen?
7. Do customers send changes, cancellations or reminders for existing orders, and should these be handled automatically?
8. Can you provide anonymized sample mails and PDFs for testing?

## 3. Data Extraction

1. Do you accept automatic extraction with a small error rate if uncertain cases are checked by a person, or must every order be checked by a human?
2. How should uncertain extractions be handled (confidence threshold, always review certain customers or large orders)?
3. May order data be processed by a cloud AI service, and are there restrictions on the hosting region or data processing agreements?
4. Should corrections made by employees be used to improve the extraction over time?

## 4. Validation and Business Rules

1. What are the business rules for a valid order (minimum and maximum quantity, delivery date in the future, allowed delivery countries)?
2. Are customers and articles validated against master data, and where does this data live (ERP, Excel, database)?
3. What should happen if an article number is unknown or ambiguous, or if the customer cannot be matched?
4. Do prices, discounts or credit limits have to be checked before an order is submitted?
5. Are there customer-specific rules?

## 5. ERP Integration

1. Which ERP system do you use, and which interface is available (REST or SOAP API, OData, file import, database access)?
2. Is there a test or sandbox system?
3. Which fields does the ERP require to create an order, and what responses does it return on success and on rejection (error codes, messages)?
4. Does the ERP detect duplicate submissions, or must we prevent sending the same order twice?
5. What are the ERP's availability windows and rate limits, and how should we behave when it is unavailable (retry, queue, alert)?
6. How many retries are acceptable before a person is notified?
7. Do status changes in the ERP (cancellation, delivery) need to be shown in the dashboard?

## 6. Errors and Quality

1. What exactly counts as an error for you (a field could not be extracted, a value was extracted wrongly, validation failed, the ERP rejected the order, an order was transferred wrongly, an order was lost or processed twice)?
2. Who decides that something is an error: the system through rules, the ERP through a rejection, or a person during or after review?
3. How are errors found later reported back to the system?
4. What is the current error rate in the manual process, and what error rate is acceptable after automation?
5. What is the main goal of the automation: fewer errors, faster processing, or both?
6. Which is worse for you: an order waiting for review, or a wrong order sent to the ERP?
7. How should error types be categorized for reporting (extraction error, validation error, ERP error, human error)?
8. Should errors trigger notifications (e-mail, Teams), for whom, and when?

## 7. Duplicate Orders

1. How do duplicates occur today (the customer sends the order twice, forwards it, replies with an update)?
2. Which attributes identify the same order (customer order number, sender and subject, content)?
3. Should a suspected duplicate be rejected automatically or shown to a person?
4. How far back should duplicates be checked?

## 8. Manual Review and Roles

1. Which roles in your organization should interact with the system (for example sales administration, order clerk, team lead, IT administrator), and how many users does each role have?
2. Who reviews and corrects orders, and is a four-eyes principle required in certain cases?
3. Which rights does each role need (view, correct, release to the ERP, delete, manage users)?
4. Are there groups or teams (by region, product line, customer group) that may only see their own orders?
5. What is the expected response time for orders waiting for review, and what happens when nobody reacts (reminder, escalation)?
6. Must changes be traceable (who changed what and when)?

## 9. Dashboard and Reporting

1. Who will use the dashboard (operations, management), and do they need different views?
2. Which key figures matter most (orders per day, throughput time, error rate, share of automatic processing, open reviews)?
3. Which time ranges and filters are needed (day, week, customer, status)?
4. Is an export or a scheduled report required?
5. Should the dashboard update live or on demand?

## 10. Security, Privacy and Compliance

1. How do users sign in today (Microsoft Entra ID, single sign-on, other), and is multi-factor authentication required?
2. Which data protection rules apply (GDPR, internal policies), and may the data be stored only in the EU?
3. How long must original mails and order data be kept, and when must they be deleted?
4. Do orders contain sensitive data that requires encryption or restricted access?
5. Are there audit requirements, such as proof of who released which order?
6. Is there a security review or approval process for new software and cloud services?

## 11. Volume, Availability and Operations

1. Is the volume of 50 to 100 orders per day constant, or are there peaks (month end, seasonal campaigns)? What growth do you expect?
2. How quickly must an order be processed after the mail arrives?
3. What downtime is acceptable, and who supports and monitors the system?
4. Which hosting do you prefer (your own Azure tenant, ours), and are there existing Azure resources or policies?
5. Which logging and monitoring tools are already in use?

## 12. Current Process and Rollout

1. What does the manual process look like in detail, how long does an order take today, and who does it?
2. Should the Excel list be kept in parallel or fully replaced by the dashboard?
3. Should the system run in parallel with the manual process at first to compare results?
4. What are the success criteria for a pilot (time saved, error rate, share of automated orders)?
5. Are there other channels (portal, EDI, fax) or customers to include later?
6. What budget and timeline are planned for a production version?
