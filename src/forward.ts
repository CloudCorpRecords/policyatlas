/**
 * policyatlas core: a forwarding client for the hosted
 * MCP server at https://indiainsurances.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://indiainsurances.com/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `policyatlas error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://indiainsurances.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/policyatlas.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "search_policies",
    "description": "Find Indian insurance products by words in the name, insurer (slug), type of insurance (category slug from list_categories), line (life, health, general) or status (active, withdrawn). A UIN in q returns that product. Start here when you only have a name.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "q": {
          "type": "string",
          "description": "Product name words or a UIN"
        },
        "category": {
          "type": "string",
          "description": "Category slug, e.g. health-indemnity, term-life, motor-car"
        },
        "insurer": {
          "type": "string",
          "description": "Insurer slug from get_insurer or the results"
        },
        "line": {
          "type": "string",
          "enum": [
            "life",
            "health",
            "general"
          ],
          "description": "The line argument for search_policies. Type: string. One of: life, health, general."
        },
        "status": {
          "type": "string",
          "enum": [
            "active",
            "withdrawn"
          ],
          "description": "The status argument for search_policies. Type: string. One of: active, withdrawn."
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 100,
          "description": "The limit argument for search_policies. Type: integer."
        },
        "offset": {
          "type": "integer",
          "minimum": 0,
          "description": "The offset argument for search_policies. Type: integer."
        }
      }
    }
  },
  {
    "name": "get_policy",
    "description": "Everything about one product by UIN: each fact read from its documents (waiting periods, limits, co-pay, exclusions, claims, renewal rights...) with the verbatim policy para (field `quote`), the clause and page it came from, its check status, and the law behind it; plus its documents, versions, where to buy and where to claim. status \"not-stated\" means the documents do not say: never fill it from memory.",
    "inputSchema": {
      "type": "object",
      "required": [
        "uin"
      ],
      "properties": {
        "uin": {
          "type": "string",
          "description": "IRDAI UIN of the product"
        }
      }
    }
  },
  {
    "name": "search_policy_text",
    "description": "Full-text search inside one product's documents (wording, prospectus, CIS) for words like 'cataract', 'air ambulance', 'suicide'. Returns matching clauses with page and link. Use when get_policy does not cover the question.",
    "inputSchema": {
      "type": "object",
      "required": [
        "uin",
        "q"
      ],
      "properties": {
        "uin": {
          "type": "string",
          "description": "Product UIN"
        },
        "q": {
          "type": "string",
          "description": "Words to find"
        }
      }
    }
  },
  {
    "name": "get_policy_clause",
    "description": "The exact text of one clause by clause_id (from get_policy sources or search_policy_text), with its pages and the product it belongs to.",
    "inputSchema": {
      "type": "object",
      "required": [
        "clause_id"
      ],
      "properties": {
        "clause_id": {
          "type": "integer",
          "description": "The clause id argument for get_policy_clause. Type: integer."
        }
      }
    }
  },
  {
    "name": "compare_policies",
    "description": "Two to four products side by side on the same fields, with differences flagged and each value sourced. Products of the same category compare best. Nothing is scored: explain the trade-offs to the user.",
    "inputSchema": {
      "type": "object",
      "required": [
        "uins"
      ],
      "properties": {
        "uins": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "minItems": 2,
          "maxItems": 4,
          "description": "The uins argument for compare_policies. Type: array."
        }
      }
    }
  },
  {
    "name": "list_categories",
    "description": "The types of insurance (health, critical illness, term life, ULIP, motor, home, travel...) with slugs and product counts. With category, the fields read for that type and what each means.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "category": {
          "type": "string",
          "description": "Category slug, to get its fields"
        }
      }
    }
  },
  {
    "name": "get_insurer",
    "description": "An insurer by slug (or all insurers without one): registration, type, claim and complaint record by year with source, claim and grievance contacts, and its products.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "slug": {
          "type": "string",
          "description": "Insurer slug; omit for the list"
        }
      }
    }
  },
  {
    "name": "search_insurance_law",
    "description": "Indian insurance law: the Insurance Act, IRDAI regulations and master circulars, ombudsman rules. Without slug: the instruments, and with q the sections that hold the most of its words (each with its text and link); with slug, the instrument with all its sections and plain-language notes.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "q": {
          "type": "string",
          "description": "Words, e.g. moratorium, free look, grievance"
        },
        "slug": {
          "type": "string",
          "description": "Instrument slug from the list"
        }
      }
    }
  },
  {
    "name": "insurer_contacts",
    "description": "How to reach an insurer for claims and complaints: claim and cashless desks, customer care, grievance e-mails, the Grievance Redressal Officer, senior citizen desks, escalation, with each value's source page and date. Use the value exactly; tell the user to check the source.",
    "inputSchema": {
      "type": "object",
      "required": [
        "insurer"
      ],
      "properties": {
        "insurer": {
          "type": "string",
          "description": "Insurer slug (from get_insurer or search_policies)"
        }
      }
    }
  },
  {
    "name": "complaint_path",
    "description": "The step-by-step route to resolve a claim or complaint with an insurer: the insurer (reply due in 14 days), its Grievance Redressal Officer, IRDAI Bima Bharosa, the Insurance Ombudsman office for the user's state (free, up to Rs 50 lakh, within a year) and the consumer commission, each with contacts, deadlines, the rule that applies and the forms to use.",
    "inputSchema": {
      "type": "object",
      "required": [
        "insurer"
      ],
      "properties": {
        "insurer": {
          "type": "string",
          "description": "Insurer slug"
        },
        "issue": {
          "type": "string",
          "enum": [
            "claim-rejected",
            "claim-partly-paid",
            "claim-delayed",
            "late-intimation",
            "cashless-denied",
            "refund",
            "service",
            "mis-selling",
            "other"
          ],
          "description": "The issue argument for complaint_path. Type: string. One of: claim-rejected, claim-partly-paid, claim-delayed, late-intimation, cashless-denied, refund, service, mis-selling, other."
        },
        "state": {
          "type": "string",
          "description": "Indian state or UT where the user lives, e.g. Karnataka"
        }
      }
    }
  },
  {
    "name": "draft_complaint",
    "description": "A complaint letter ready to send, to the insurer (level insurer), its Grievance Redressal Officer (gro) or the Insurance Ombudsman (ombudsman, in the form Rule 14 requires), with to/cc addresses, subject, body and a mailto link. Ask the user for the facts; leave [BRACKETS] for anything unknown. Nothing is stored. The user sends it.",
    "inputSchema": {
      "type": "object",
      "required": [
        "insurer"
      ],
      "properties": {
        "insurer": {
          "type": "string",
          "description": "Insurer slug"
        },
        "level": {
          "type": "string",
          "enum": [
            "insurer",
            "gro",
            "ombudsman"
          ],
          "description": "The level argument for draft_complaint. Type: string. One of: insurer, gro, ombudsman."
        },
        "issue": {
          "type": "string",
          "enum": [
            "claim-rejected",
            "claim-partly-paid",
            "claim-delayed",
            "late-intimation",
            "cashless-denied",
            "refund",
            "service",
            "mis-selling",
            "other"
          ],
          "description": "The issue argument for draft_complaint. Type: string. One of: claim-rejected, claim-partly-paid, claim-delayed, late-intimation, cashless-denied, refund, service, mis-selling, other."
        },
        "state": {
          "type": "string",
          "description": "State, for the Ombudsman office"
        },
        "policy_number": {
          "type": "string",
          "description": "Policy number"
        },
        "claim_number": {
          "type": "string",
          "description": "Claim number"
        },
        "uin": {
          "type": "string",
          "description": "Product UIN"
        },
        "name": {
          "type": "string",
          "description": "Complainant name"
        },
        "address": {
          "type": "string",
          "description": "Postal address"
        },
        "phone": {
          "type": "string",
          "description": "Phone"
        },
        "email": {
          "type": "string",
          "description": "E-mail"
        },
        "facts": {
          "type": "string",
          "description": "What happened, with dates"
        },
        "relief": {
          "type": "string",
          "description": "What the user wants"
        },
        "amount": {
          "type": "string",
          "description": "Amount in rupees"
        },
        "earlier_reference": {
          "type": "string",
          "description": "Reference of the earlier complaint to the insurer"
        },
        "earlier_date": {
          "type": "string",
          "description": "Date of that complaint"
        }
      }
    }
  },
  {
    "name": "find_forms",
    "description": "An insurer's forms: claim forms, complaint and grievance forms, service requests (nominee, refund, surrender, KYC) and proposal forms, with field counts and the original PDF.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "insurer": {
          "type": "string",
          "description": "Insurer slug"
        },
        "purpose": {
          "type": "string",
          "enum": [
            "claim",
            "complaint",
            "service",
            "proposal"
          ],
          "description": "The purpose argument for find_forms. Type: string. One of: claim, complaint, service, proposal."
        },
        "q": {
          "type": "string",
          "description": "Words in the title or in what the form is for, e.g. death, nominee, cashless"
        }
      }
    }
  },
  {
    "name": "get_form",
    "description": "One form, field by field as printed: sections, each field's label, type, whether required and what to write; documents to attach; where to send it; deadlines; and, for fillable PDFs, the PDF's own field names. Walk the user through it one field at a time; never invent answers.",
    "inputSchema": {
      "type": "object",
      "required": [
        "id"
      ],
      "properties": {
        "id": {
          "type": "integer",
          "description": "Form id from find_forms or complaint_path"
        }
      }
    }
  },
  {
    "name": "about_dataset",
    "description": "What IndiaInsurances holds: counts of insurers, products, products read clause by clause, documents and facts, and the data date.",
    "inputSchema": {
      "type": "object",
      "properties": {}
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `policyatlas error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class PolicyatlasClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "policyatlas", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): PolicyatlasClient {
  return new PolicyatlasClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new PolicyatlasClient(deps).callTool(name, args);
}
