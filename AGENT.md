# Automated Operational Hub

## Summary

This repository is the backend for a single-outlet Automated Operational Hub built on NestJS, Prisma, PostgreSQL, BullMQ, and Redis.

The system accepts inbound WhatsApp messages through a webhook, stores every message as an immutable audit log, uses OpenAI multimodal extraction to read text and images, persists structured operational data, and sends a daily recap back to WhatsApp at 17:00.

Version 1 is intentionally scoped to a single outlet. There is no outlet dimension in the schema yet.

## Product Definition

The product exists to remove manual data entry from day-to-day outlet operations.

Staff should be able to:
- send a text message such as `Pemasukan hari ini: QRIS 100rb, cash 50rb`
- send a photo of handwritten notes or issue evidence
- report operational problems such as gas shortage, missing ingredients, or QRIS problems

Owners or managers should receive:
- a clean daily sales recap
- a list of unresolved operational issues
- auditable traceability back to the original WhatsApp message

Core product goals:
- zero-input reporting over WhatsApp
- centralized operational truth in PostgreSQL
- AI-assisted extraction from text and images
- scheduled operational recap without manual rekap

## Locked Architecture

### Runtime

- Framework: NestJS
- Database: PostgreSQL via Prisma
- Queue and scheduling: BullMQ with Redis
- AI extraction: OpenAI multimodal
- Transport pattern: fast webhook ingestion, async worker processing

### Request Path

The inbound webhook must stay thin:
1. receive provider payload
2. verify provider authenticity through an adapter boundary
3. normalize the payload into an internal message shape
4. persist the raw WhatsApp message
5. enqueue async processing
6. return success quickly without waiting for AI or outbound delivery

Heavy work must not happen in the HTTP request path.

### Provider Boundary

The implementation must not hardcode a specific WhatsApp provider into the domain logic.

Use a provider adapter boundary so the system can later support Meta, Twilio, or another relay without rewriting the extraction and persistence flow.

## Database Contract

### `raw_whatsapp_messages`

Purpose:
- append-only audit log for every inbound message
- source of truth for replay, debugging, and traceability

Fields:
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `message_id TEXT UNIQUE`
- `sender_name TEXT`
- `sender_phone TEXT`
- `message_text TEXT`
- `image_url TEXT`
- `created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()`

Rules:
- every inbound WhatsApp message must create exactly one raw row unless it is a duplicate `message_id`
- duplicate webhook deliveries must not create duplicate raw rows

### `daily_reports`

Purpose:
- one extracted sales record per source message
- not one snapshot row per day

Fields:
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `report_date DATE DEFAULT CURRENT_DATE`
- `qris_amount DECIMAL(15, 2) DEFAULT 0`
- `cash_amount DECIMAL(15, 2) DEFAULT 0`
- `total_revenue DECIMAL(15, 2) DEFAULT 0`
- `ai_confidence_score FLOAT`
- `review_status VARCHAR(30) DEFAULT 'APPROVED'`
- `raw_message_id UUID REFERENCES raw_whatsapp_messages(id)`
- `created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()`

Rules:
- each message that contains sales data creates one row in `daily_reports`
- daily totals are computed by aggregation on `report_date`
- low-confidence extraction is still saved and marked with `review_status = 'PENDING_REVIEW'`
- `total_revenue` should equal `qris_amount + cash_amount`

### `operational_issues`

Purpose:
- structured issue tracking from WhatsApp reports

Fields:
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `issue_type VARCHAR(50)`
- `description TEXT`
- `status VARCHAR(20) DEFAULT 'OPEN'`
- `review_status VARCHAR(30) DEFAULT 'APPROVED'`
- `image_proof_url TEXT`
- `reported_by TEXT`
- `raw_message_id UUID REFERENCES raw_whatsapp_messages(id)`
- `created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()`

Rules:
- issue lifecycle uses `OPEN`, `IN_PROGRESS`, `RESOLVED`
- low-confidence AI extraction is still persisted and marked with `review_status = 'PENDING_REVIEW'`
- issue records must preserve traceability to the raw source message

## Internal Interfaces

### Normalized Inbound Message

All provider-specific webhook payloads must be normalized into one internal shape before entering the domain flow.

Required shape:

```ts
type NormalizedWhatsAppMessage = {
  messageId: string;
  senderName?: string;
  senderPhone: string;
  text?: string;
  imageUrl?: string;
  receivedAt: string;
};
```

Rules:
- `messageId` is the idempotency key
- `text` and `imageUrl` may both exist on the same message
- the domain layer must not read provider-native payload fields directly

### AI Extraction Result

The AI processing layer must classify and extract in one pass.

Required shape:

```ts
type ExtractionIntent = 'sales' | 'issue' | 'mixed' | 'unknown';

type SalesExtraction = {
  reportDate?: string;
  qrisAmount?: number;
  cashAmount?: number;
  totalRevenue?: number;
};

type IssueExtraction = {
  issueType?: 'GAS' | 'BAHAN' | 'QRIS' | 'LAINNYA';
  description?: string;
  imageProofUrl?: string;
};

type AiExtractionResult = {
  intent: ExtractionIntent;
  confidenceScore: number;
  requiresReview: boolean;
  sales?: SalesExtraction;
  issue?: IssueExtraction;
};
```

Rules:
- `confidenceScore` is a float from `0.0` to `1.0`
- `requiresReview` becomes `true` when confidence is below the implementation threshold
- `mixed` may produce both a sales record and an issue record from one raw message
- `unknown` still preserves the raw audit row even if no domain row is created

### Outbound Daily Recap Payload

The recap module must build a provider-agnostic outbound message shape.

Required shape:

```ts
type DailyRecapMessage = {
  target: string;
  reportDate: string;
  qrisTotal: number;
  cashTotal: number;
  revenueTotal: number;
  unresolvedIssues: Array<{
    issueType: string;
    description: string;
    status: string;
  }>;
  text: string;
};
```

Rules:
- outbound transport is separate from recap composition
- `text` must already be fully formatted before it reaches the provider adapter

## Application Modules

### `whatsapp`

Responsibilities:
- expose inbound webhook endpoint
- validate signature or provider auth through an adapter contract
- normalize inbound payload into `NormalizedWhatsAppMessage`
- expose outbound sender adapter for recap delivery

### `message-ingestion`

Responsibilities:
- persist `raw_whatsapp_messages`
- enforce idempotency on `message_id`
- enqueue async processing job

### `ai-processing`

Responsibilities:
- call OpenAI multimodal with text and image context
- classify message intent
- extract structured sales and issue data
- calculate confidence and review flag

### `reports`

Responsibilities:
- persist `daily_reports`
- calculate `total_revenue`
- aggregate totals by date for recap

### `issues`

Responsibilities:
- persist `operational_issues`
- manage issue status lifecycle
- provide unresolved issue queries for recap

### `recap`

Responsibilities:
- fetch current-day sales totals
- fetch unresolved issues
- compose the final WhatsApp recap message

### `queue`

Responsibilities:
- define BullMQ queues for inbound processing and outbound recap delivery
- configure retries and backoff
- run repeatable 17:00 recap job

## Runtime Behavior

### Inbound Processing

Expected flow:
1. webhook receives message
2. provider payload is normalized
3. raw message is inserted or deduplicated by `message_id`
4. a processing job is queued
5. worker loads the raw message
6. OpenAI extracts structured data
7. sales and issue records are persisted depending on intent
8. low-confidence results are saved with review flags

### Daily Recap

The repeatable BullMQ job runs every day at 17:00 local business time and must:
1. aggregate all `daily_reports` for the day
2. list unresolved `operational_issues`
3. build a human-readable summary
4. send the recap through the WhatsApp outbound adapter

The recap must include:
- total QRIS
- total cash
- total revenue
- unresolved issues that are still not `RESOLVED`

### Failure Handling

Rules:
- raw message persistence is the first durable step
- AI or outbound failures must not erase audit data
- worker jobs must be retryable
- duplicate inbound deliveries must remain idempotent

## Acceptance Scenarios

The implementation is correct when these scenarios pass:

1. A plain-text sales message creates one raw message row and one `daily_reports` row.
2. A photo-backed issue report creates one raw message row and one `operational_issues` row.
3. A mixed message can create both a sales record and an issue record from the same raw message.
4. A low-confidence extraction still persists records and marks them as `PENDING_REVIEW`.
5. A duplicate WhatsApp `message_id` does not create duplicate raw or derived rows.
6. The 17:00 recap correctly summarizes today's totals and unresolved issues.
7. A worker failure still leaves the original inbound message recoverable from `raw_whatsapp_messages`.

## Defaults and Assumptions

- Version 1 is single-outlet only.
- OpenAI multimodal is the selected AI provider.
- BullMQ + Redis is the selected async runtime.
- Inbound WhatsApp uses a webhook adapter boundary rather than provider-specific domain logic.
- `daily_reports` is append-only per source message.
- Low-confidence extraction is stored, not rejected.
- Review state defaults:
  - `APPROVED` for acceptable-confidence results
  - `PENDING_REVIEW` for low-confidence results
