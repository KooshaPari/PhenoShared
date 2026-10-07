# Basket — consolidated contracts and reference implementation

Document baseline: **SH-SPEC-001-R1.3.0-e0ea995088748f35**
Specification: SH-SPEC-001 Rev 1.3.0 | Source PRD: Basket V1.2 | Date: 5 October 2026

This file contains complete V1 and full-target interface namespaces, each with its schema definitions and internally resolvable references. The target API is NOT the V1 runtime; legacy `/v1` URL spelling there is API versioning, not authorization to ship those product features. The V1 release manifest controls its allowlist and operator roles.

Use native blocks for implementation; the four-backtick fences preserve exact UTF-8 source bytes. FILE-BEGIN hashes allow extraction and verification. This is not a running service. SQL has not executed against PostgreSQL; production authentication, grants, migration and concurrency tests remain required. The offline reference functions demonstrate selected rules and are not production source extractors, billing engines, encryption or durable mail delivery.

Standalone schema files and JSON/YAML duplicates are intentionally not repeated here: both OpenAPI blocks include all of their component schemas once. The engineering archive retains native standalone mirrors for developer tooling. Do not expand that archive into project uploads.

## Navigation by task

| Task | Authoritative native block |
|---|---|
| V1 release boundaries and operator roles | release/v1.manifest.json |
| V1 API and data contracts | contracts/v1/openapi.yaml |
| V1 retailer adaptation | contracts/v1/adapter.interface.ts |
| V1 relational design | db/v1/001_foundation.reference.sql |
| Additive V2 identity migration | db/v2/002_identity_bridge.reference.sql |
| Full-target APIs, not V1 endpoints | contracts/openapi.yaml |
| Full-target relational design | db/001_core.reference.sql |
| Selected offline rules | reference/basket_v1.py and reference/rules.py |



Status: complete working design plus scoped preview/reference implementation; not an operated or deployed product. This is one of exactly three generated project-knowledge files. Source originals are unchanged.


## Native source: contracts/drop/preview.openapi.json

<!-- FILE-BEGIN: contracts/drop/preview.openapi.json SHA256: 7523b91d6b47e6ae7e129d30f6e36814e744ba194b66ca6538275b5c29eb6849 -->
````json
{
  "openapi": "3.1.0",
  "info": {
    "title": "Actual owner-preview surface, NOT full V1 service",
    "version": "1.3.0"
  },
  "paths": {
    "/api/capabilities": {
      "get": {
        "operationId": "capabilities",
        "description": "Read truthful enabled flags; a configured source call is not a qualified merchant adapter.",
        "responses": {
          "200": {
            "description": "Typed result; still source-specific/unqualified",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Capabilities"
                }
              }
            }
          },
          "400": {
            "description": "Invalid input",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Disabled/policy/unsupported capability",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed"
          },
          "502": {
            "description": "Source unavailable, failed fetch or invalid source response; no accepted observation"
          }
        }
      }
    },
    "/api/source": {
      "get": {
        "operationId": "source",
        "description": "Fetch a known allowlisted source ID only after explicit policy/enabled configuration. Defaults503.",
        "responses": {
          "200": {
            "description": "Typed result; still source-specific/unqualified"
          },
          "400": {
            "description": "Invalid input",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Disabled/policy/unsupported capability",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed"
          },
          "502": {
            "description": "Source unavailable, failed fetch or invalid source response; no accepted observation"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "maxLength": 80
            }
          }
        ]
      }
    },
    "/api/resolve": {
      "post": {
        "operationId": "resolve",
        "description": "Resolve a submitted URL under explicit source policy and bounded safe-fetch rules. No headless JavaScript fallback or exact-variant claim. Defaults503.",
        "responses": {
          "200": {
            "description": "Typed result; still source-specific/unqualified"
          },
          "400": {
            "description": "Invalid input",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Disabled/policy/unsupported capability",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed"
          },
          "502": {
            "description": "Source unavailable, failed fetch or invalid source response; no accepted observation"
          },
          "415": {
            "description": "JSON content type required"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": [
                  "url"
                ],
                "additionalProperties": false,
                "properties": {
                  "url": {
                    "type": "string",
                    "format": "uri",
                    "maxLength": 4096
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "Error": {
        "type": "object",
        "required": [
          "error"
        ],
        "properties": {
          "error": {
            "type": "string"
          },
          "message": {
            "type": "string"
          }
        },
        "additionalProperties": true
      },
      "Capabilities": {
        "type": "object",
        "required": [
          "release",
          "profile",
          "liveSourceCalls",
          "liveSourceQualification",
          "backgroundMonitoring",
          "emailDelivery",
          "accounts",
          "checkout",
          "projectUI"
        ],
        "properties": {
          "liveSourceCalls": {
            "type": "boolean"
          },
          "liveSourceQualification": {
            "type": "boolean"
          },
          "backgroundMonitoring": {
            "type": "boolean"
          },
          "emailDelivery": {
            "type": "boolean"
          },
          "accounts": {
            "type": "boolean"
          },
          "privateWalletSecretStorage": {
            "type": "boolean"
          },
          "globalSearch": {
            "type": "boolean"
          },
          "checkout": {
            "type": "boolean"
          },
          "projectUI": {
            "type": "boolean"
          },
          "release": {
            "const": "DROP-1.3.0"
          },
          "profile": {
            "const": "owner-preview"
          },
          "sourceMode": {
            "type": "string"
          }
        }
      }
    }
  }
}
````
<!-- FILE-END: contracts/drop/preview.openapi.json -->

## Native source: contracts/drop/capture-handoff.schema.json

<!-- FILE-BEGIN: contracts/drop/capture-handoff.schema.json SHA256: 4051ce7d8b2b70d14b671db0c6bf84de93b82c16f78384ea76ce9fd938b170a9 -->
````json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Untrusted reviewed extension handoff",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "version",
    "url",
    "title",
    "variant",
    "source"
  ],
  "properties": {
    "version": {
      "const": 1
    },
    "url": {
      "type": "string",
      "format": "uri",
      "maxLength": 4096
    },
    "title": {
      "type": "string",
      "maxLength": 160
    },
    "variant": {
      "type": "string",
      "maxLength": 200
    },
    "source": {
      "const": "extension"
    }
  }
}
````
<!-- FILE-END: contracts/drop/capture-handoff.schema.json -->

## Native source: release/attestation.schema.json

<!-- FILE-BEGIN: release/attestation.schema.json SHA256: e2a100202feb49284cd6a8fd47b6d3a7d2eba83ddf2d19429d528fed86d51f6a -->
````json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Independent scope attestation",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "key_id",
    "record",
    "signature_b64"
  ],
  "properties": {
    "key_id": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "signature_b64": {
      "type": "string",
      "minLength": 80,
      "maxLength": 128
    },
    "record": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "scope",
        "artifact_sha256",
        "oracle_lock_sha256",
        "evidence_hashes",
        "status",
        "independent_of_implementation",
        "reviewed_at",
        "expires_at"
      ],
      "properties": {
        "scope": {
          "type": "string",
          "minLength": 1,
          "maxLength": 120
        },
        "artifact_sha256": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$"
        },
        "oracle_lock_sha256": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$"
        },
        "evidence_hashes": {
          "type": "array",
          "minItems": 1,
          "maxItems": 100,
          "items": {
            "type": "string",
            "pattern": "^[0-9a-f]{64}$"
          }
        },
        "status": {
          "const": "PASS"
        },
        "independent_of_implementation": {
          "const": true
        },
        "reviewed_at": {
          "type": "string",
          "format": "date-time"
        },
        "expires_at": {
          "type": "string",
          "format": "date-time"
        }
      }
    }
  }
}
````
<!-- FILE-END: release/attestation.schema.json -->

## Native source: release/v1.manifest.json

<!-- FILE-BEGIN: release/v1.manifest.json SHA256: f3668fa1e510db409f52e1b0a42b417f4b2e03a6f8fb14cc9f21834b497aa603 -->
````json
{
  "release": "V1",
  "source_prd": "Basket1.2",
  "spec_revision": "1.2",
  "deployed": false,
  "allowed_operations": [
    "resolveCapture",
    "getCapture",
    "createWatch",
    "listWatches",
    "getWatch",
    "updateWatch",
    "deleteWatch",
    "getWatchHistory",
    "recordOutcome",
    "listWallet",
    "createWalletItem",
    "updateWalletItem",
    "deleteWalletItem",
    "revealWalletCode",
    "listRetailers",
    "setRetailerFollow",
    "getRetailerOffers",
    "listAlerts",
    "createOutboundRoute",
    "getPreferences",
    "updatePreferences",
    "requestExport",
    "getExportStatus",
    "deleteAccount",
    "getOperation",
    "getOperatorSourceHealth",
    "setSourceControl",
    "correctObservation",
    "listOperatorReviewCases",
    "suppressSourceAlerts"
  ],
  "allowed_capabilities": [
    "home",
    "capture",
    "retailer_local_identity",
    "wishlist",
    "local_history",
    "local_watch",
    "manual_wallet",
    "wallet_reminders",
    "retailer_follow",
    "brand_watch",
    "email",
    "savings_outcome",
    "disclosed_referral",
    "privacy",
    "founder_admin"
  ],
  "denied_capabilities": [
    "cross_retailer_match",
    "all_retailer_search",
    "effective_price",
    "genie",
    "external_ai",
    "account_connections",
    "card_transactions",
    "coupon_auto_apply",
    "checkout_execute",
    "package_tracking",
    "social_sharing",
    "forecast",
    "project_collaboration",
    "project_traceability_in_shopper_ui"
  ],
  "allowed_jobs": [
    "resolve_link",
    "check_variant",
    "ingest_retailer_offers",
    "evaluate_local_alerts",
    "deliver_email",
    "send_digest",
    "schedule_wallet_reminders",
    "recheck_anomaly",
    "privacy_delete",
    "privacy_export",
    "retention_sweep"
  ],
  "cohorts": [
    "F7",
    "FS2_separately_qualified"
  ],
  "default_check_interval_hours": 24,
  "attempt_coverage_window_hours": 26,
  "stale_after_hours": 72,
  "stale_after_consecutive_failures": 2,
  "source_policy_required": true,
  "operation_roles": {
    "getOperatorSourceHealth": [
      "operator"
    ],
    "setSourceControl": [
      "operator"
    ],
    "correctObservation": [
      "operator"
    ],
    "listOperatorReviewCases": [
      "operator"
    ],
    "suppressSourceAlerts": [
      "operator"
    ]
  },
  "knowledge_file_budget": 3
}
````
<!-- FILE-END: release/v1.manifest.json -->

## Native source: contracts/v1/openapi.yaml

<!-- FILE-BEGIN: contracts/v1/openapi.yaml SHA256: 9556d147a07367fdd5e0517c8e74fb8a8eead15751ebd349d2c36e79ad4f1471 -->
````yaml
openapi: 3.1.0
info:
  title: Basket V1 release API — design contract
  version: 1.1-design
  description: Source Basket PRD V1.2. Not deployed. API release V1 forbids matching/search/Genie/card
    connections/checkout. The server derives ownership from authenticated identity.
    Cookie mutations require CSRF/origin checks; bearer clients require audience validation.
    Wallet patches validate the fully merged record before commit.
servers:
- url: https://basket-api.invalid/api
security:
- sessionCookie: []
- accessToken: []
paths:
  /captures/resolve:
    post:
      operationId: resolveCapture
      summary: Resolve capture
      x-product-release: V1
      x-source-requirements:
      - SF-01
      - SF-02
      - SF-03
      - SF-04
      - SF-06
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Capture'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CaptureRequest'
  /captures/{id}:
    get:
      operationId: getCapture
      summary: Get capture
      x-product-release: V1
      x-source-requirements:
      - BK-PERF-001
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Capture'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /watches:
    post:
      operationId: createWatch
      summary: Create watch
      x-product-release: V1
      x-source-requirements:
      - SF-05
      - WL-01
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '201':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Watch'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WatchCreate'
    get:
      operationId: listWatches
      summary: List watches
      x-product-release: V1
      x-source-requirements:
      - WL-01
      - WL-02
      x-design-addition: false
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WatchPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /watches/{id}:
    get:
      operationId: getWatch
      summary: Get watch
      x-product-release: V1
      x-source-requirements:
      - WL-01
      - BK-API-001
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Watch'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    patch:
      operationId: updateWatch
      summary: Update watch
      x-product-release: V1
      x-source-requirements:
      - WL-03
      - WL-05
      x-design-addition: false
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Watch'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WatchPatch'
    delete:
      operationId: deleteWatch
      summary: Delete watch
      x-product-release: V1
      x-source-requirements:
      - WL-05
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: If-Match
        in: header
        required: true
        schema:
          type: string
          pattern: ^"[1-9][0-9]*"$
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /watches/{id}/history:
    get:
      operationId: getWatchHistory
      summary: Get watch history
      x-product-release: V1
      x-source-requirements:
      - WL-04
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ObservationPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /watches/{id}/outcomes:
    post:
      operationId: recordOutcome
      summary: Record outcome
      x-product-release: V1
      x-source-requirements:
      - BK-VAL-001
      x-design-addition: false
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '201':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Outcome'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/OutcomeRequest'
  /wallet:
    get:
      operationId: listWallet
      summary: List wallet
      x-product-release: V1
      x-source-requirements:
      - WA-01
      - WA-05
      x-design-addition: false
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WalletPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    post:
      operationId: createWalletItem
      summary: Create wallet item
      x-product-release: V1
      x-source-requirements:
      - WA-01
      - WA-02
      - WA-04
      - WA-05
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '201':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Wallet'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WalletCreate'
  /wallet/{id}:
    patch:
      operationId: updateWalletItem
      summary: Update wallet item
      x-product-release: V1
      x-source-requirements:
      - WA-01
      - WA-03
      x-design-addition: false
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Wallet'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WalletPatch'
    delete:
      operationId: deleteWalletItem
      summary: Delete wallet item
      x-product-release: V1
      x-source-requirements:
      - BK-WAL-003
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: If-Match
        in: header
        required: true
        schema:
          type: string
          pattern: ^"[1-9][0-9]*"$
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /wallet/{id}/reveal:
    post:
      operationId: revealWalletCode
      summary: Reveal wallet code
      x-product-release: V1
      x-source-requirements:
      - WA-05
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RevealedSecret'
          headers:
            Cache-Control:
              schema:
                type: string
                const: no-store
              description: Never shared-cache private value or export capability
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/RevealRequest'
  /retailers:
    get:
      operationId: listRetailers
      summary: List retailers
      x-product-release: V1
      x-source-requirements:
      - WL-06
      x-design-addition: false
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RetailerPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /retailers/{id}/follow:
    put:
      operationId: setRetailerFollow
      summary: Set retailer follow
      x-product-release: V1
      x-source-requirements:
      - WL-06
      - RS-02
      x-design-addition: false
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Retailer'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/FollowRequest'
  /retailers/{id}/offers:
    get:
      operationId: getRetailerOffers
      summary: Get retailer offers
      x-product-release: V1
      x-source-requirements:
      - RS-01
      - RS-04
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RetailerOfferPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /alerts:
    get:
      operationId: listAlerts
      summary: List alerts
      x-product-release: V1
      x-source-requirements:
      - OP-04
      x-design-addition: false
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AlertPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /outbound-links:
    post:
      operationId: createOutboundRoute
      summary: Create outbound route
      x-product-release: V1
      x-source-requirements:
      - SF-07
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '201':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/OutboundRoute'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/OutboundRequest'
  /me/preferences:
    get:
      operationId: getPreferences
      summary: Get preferences
      x-product-release: V1
      x-source-requirements:
      - WL-02
      x-design-addition: true
      parameters: []
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Preferences'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    patch:
      operationId: updatePreferences
      summary: Update preferences
      x-product-release: V1
      x-source-requirements:
      - WL-02
      - WA-02
      x-design-addition: true
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Preferences'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/PreferencesPatch'
  /me/export:
    post:
      operationId: requestExport
      summary: Request export
      x-product-release: V1
      x-source-requirements:
      - BK-API-001
      x-design-addition: true
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    get:
      operationId: getExportStatus
      summary: Get export status
      x-product-release: V1
      x-source-requirements:
      - BK-API-001
      x-design-addition: false
      parameters: []
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ExportStatus'
          headers:
            Cache-Control:
              schema:
                type: string
                const: no-store
              description: Never shared-cache private value or export capability
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /me:
    delete:
      operationId: deleteAccount
      summary: Delete account
      x-product-release: V1
      x-source-requirements:
      - BK-API-001
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: If-Match
        in: header
        required: true
        schema:
          type: string
          pattern: ^"[1-9][0-9]*"$
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /operations/{id}:
    get:
      operationId: getOperation
      summary: Get operation
      x-product-release: V1
      x-source-requirements:
      - BK-API-001
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /admin/source-health:
    get:
      operationId: getOperatorSourceHealth
      summary: getOperatorSourceHealth
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - PE-06
      - OP-01
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '200':
          description: Role-authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/OperatorSourceHealthPage'
  /admin/retailers/{id}/controls:
    post:
      operationId: setSourceControl
      summary: setSourceControl
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - OP-01
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '202':
          description: Durable command accepted; not a completed correction or source
            qualification.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SourceControlRequest'
  /admin/observations/{id}/corrections:
    post:
      operationId: correctObservation
      summary: correctObservation
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - OP-02
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '202':
          description: Durable command accepted; not a completed correction or source
            qualification.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ObservationCorrectionRequest'
  /admin/review-cases:
    get:
      operationId: listOperatorReviewCases
      summary: listOperatorReviewCases
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - OP-03
      - OP-05
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '200':
          description: Role-authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/OperatorReviewPage'
  /admin/alerts/suppressions:
    post:
      operationId: suppressSourceAlerts
      summary: suppressSourceAlerts
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - OP-01
      - OP-04
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '202':
          description: Durable command accepted; not a completed correction or source
            qualification.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/AlertSuppressionRequest'
components:
  schemas:
    Money:
      type: object
      properties:
        amount_minor:
          type: integer
          minimum: 0
          maximum: 9007199254740991
        currency:
          type: string
          pattern: ^[A-Z]{3}$
      required:
      - amount_minor
      - currency
      additionalProperties: false
    Error:
      type: object
      properties:
        code:
          type: string
          enum:
          - invalid_request
          - unauthenticated
          - forbidden
          - not_found
          - conflict
          - release_disabled
          - source_blocked
          - budget_exceeded
          - rate_limited
          - internal_error
        message:
          type: string
          minLength: 1
          maxLength: 256
        request_id:
          type: string
          minLength: 1
          maxLength: 96
        retryable:
          type: boolean
        details:
          type: object
          additionalProperties:
            type: string
            minLength: 1
            maxLength: 256
      required:
      - code
      - message
      - request_id
      - retryable
      - details
      additionalProperties: false
    VariantSelection:
      type: object
      properties:
        retailer_variant_key:
          type:
          - string
          - 'null'
          maxLength: 2048
        color:
          type:
          - string
          - 'null'
          maxLength: 2048
        size:
          type:
          - string
          - 'null'
          maxLength: 2048
        size_system:
          type:
          - string
          - 'null'
          maxLength: 2048
        quantity:
          type: integer
          minimum: 1
          maximum: 10000
      required:
      - quantity
      additionalProperties: false
    CaptureRequest:
      type: object
      properties:
        source_url:
          type: string
          format: uri
          maxLength: 4096
        source_type:
          type: string
          enum:
          - retailer
          - shopmy
          - ltk
          - unknown_wrapper
        channel:
          type: string
          enum:
          - paste
          - extension
          - os_share
        selection:
          $ref: '#/components/schemas/VariantSelection'
        manual_title:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - source_url
      - source_type
      - channel
      - selection
      additionalProperties: false
    Capture:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        version:
          type: integer
          minimum: 1
        status:
          type: string
          enum:
          - received
          - resolving
          - needs_confirmation
          - preview_ready
          - manual_only
          - rejected
          - failed
        retailer_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        local_product_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        local_variant_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        title:
          type:
          - string
          - 'null'
          maxLength: 2048
        canonical_url:
          type:
          - string
          - 'null'
          maxLength: 2048
        selection:
          $ref: '#/components/schemas/VariantSelection'
        tracking_verified:
          type: boolean
        reason:
          type:
          - string
          - 'null'
          maxLength: 2048
        created_at:
          type: string
          format: date-time
      required:
      - id
      - version
      - status
      - retailer_id
      - local_product_id
      - local_variant_id
      - title
      - canonical_url
      - selection
      - tracking_verified
      - reason
      - created_at
      additionalProperties: false
    WatchRule:
      type: object
      properties:
        events:
          type: array
          items:
            type: string
            enum:
            - any_drop
            - target
            - restock
          minItems: 1
          maxItems: 3
          uniqueItems: true
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        target_minor:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 9007199254740991
        delivery:
          type: string
          enum:
          - immediate
          - digest
        restock_enabled:
          type: boolean
      required:
      - events
      - currency
      - target_minor
      - delivery
      - restock_enabled
      additionalProperties: false
      allOf:
      - if:
          properties:
            events:
              contains:
                const: target
        then:
          properties:
            target_minor:
              type: integer
              minimum: 0
              maximum: 9007199254740991
    WatchCreate:
      type: object
      properties:
        capture_id:
          type: string
          minLength: 1
          maxLength: 96
        local_variant_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        manual_title:
          type:
          - string
          - 'null'
          maxLength: 2048
        rule:
          $ref: '#/components/schemas/WatchRule'
        notes:
          type: string
          maxLength: 5000
      required:
      - capture_id
      - local_variant_id
      - manual_title
      - rule
      additionalProperties: false
    WatchPatch:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
        rule:
          $ref: '#/components/schemas/WatchRule'
        notes:
          type: string
          maxLength: 5000
        lifecycle:
          type: string
          enum:
          - active
          - paused
          - archived
          - bought
          - not_interested
        confirmed_variant:
          $ref: '#/components/schemas/VariantSelection'
      required:
      - expected_version
      additionalProperties: false
      minProperties: 2
    Watch:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        version:
          type: integer
          minimum: 1
        capture_id:
          type: string
          minLength: 1
          maxLength: 96
        retailer_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        local_variant_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        title:
          type: string
          minLength: 1
          maxLength: 256
        selection:
          $ref: '#/components/schemas/VariantSelection'
        rule:
          $ref: '#/components/schemas/WatchRule'
        lifecycle:
          type: string
          enum:
          - active
          - paused
          - archived
          - bought
          - not_interested
        tracking:
          type: string
          enum:
          - confirmed
          - needs_confirmation
          - manual_only
          - removed
        freshness:
          type: string
          enum:
          - fresh
          - recent
          - stale
          - unknown
        last_price:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        last_observed_at:
          type:
          - string
          - 'null'
          format: date-time
        next_check_at:
          type:
          - string
          - 'null'
          format: date-time
        notes:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - id
      - version
      - capture_id
      - retailer_id
      - local_variant_id
      - title
      - selection
      - rule
      - lifecycle
      - tracking
      - freshness
      - last_price
      - last_observed_at
      - next_check_at
      - notes
      additionalProperties: false
    Observation:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        local_variant_id:
          type: string
          minLength: 1
          maxLength: 96
        check_window_id:
          type: string
          minLength: 1
          maxLength: 96
        observed_at:
          type: string
          format: date-time
        received_at:
          type: string
          format: date-time
        price:
          $ref: '#/components/schemas/Money'
        stock:
          type: string
          enum:
          - in_stock
          - out_of_stock
          - preorder
          - backorder
          - unknown
        method:
          type: string
          enum:
          - feed
          - structured_page
          - adapter
          - browser
          - manual
        confidence:
          type: string
          enum:
          - high
          - medium
          - low
        decision:
          type: string
          enum:
          - accepted
          - quarantined
          - rejected
        variant_confirmed:
          type: boolean
        context_fingerprint:
          type: string
          minLength: 1
          maxLength: 96
        evidence_ref:
          type: string
          minLength: 1
          maxLength: 96
        supersedes:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - id
      - local_variant_id
      - check_window_id
      - observed_at
      - received_at
      - price
      - stock
      - method
      - confidence
      - decision
      - variant_confirmed
      - context_fingerprint
      - evidence_ref
      - supersedes
      additionalProperties: false
    WalletExpiry:
      type: object
      properties:
        precision:
          type: string
          enum:
          - instant
          - date
          - unknown
        instant:
          type:
          - string
          - 'null'
          format: date-time
        date:
          type:
          - string
          - 'null'
          format: date
        timezone:
          type:
          - string
          - 'null'
          maxLength: 2048
        timezone_assumed:
          type: boolean
      required:
      - precision
      - instant
      - date
      - timezone
      - timezone_assumed
      additionalProperties: false
      allOf:
      - if:
          properties:
            precision:
              const: instant
        then:
          properties:
            instant:
              type: string
              format: date-time
            date:
              type: 'null'
      - if:
          properties:
            precision:
              const: date
        then:
          properties:
            date:
              type: string
              format: date
            timezone:
              type: string
              minLength: 1
              maxLength: 256
            instant:
              type: 'null'
      - if:
          properties:
            precision:
              const: unknown
        then:
          properties:
            date:
              type: 'null'
            instant:
              type: 'null'
    WalletTerms:
      type: object
      properties:
        original_text:
          type: string
          maxLength: 12000
        minimum_spend:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        exclusions:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 256
          minItems: 0
          maxItems: 50
        stackability:
          type: string
          enum:
          - unknown
          - allowed
          - disallowed
          - conditional
        channel:
          type: string
          enum:
          - unknown
          - online
          - store
          - both
        redemption_notes:
          type: string
          maxLength: 5000
      required:
      - original_text
      - minimum_spend
      - exclusions
      - stackability
      - channel
      - redemption_notes
      additionalProperties: false
    WalletCreate:
      type: object
      properties:
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - promotional_credit
          - gift_card
          - percentage_coupon
          - dollar_coupon
          - portal_credit
          - loyalty_reward
        primary_value:
          type: string
          enum:
          - amount
          - percent
          - code
        amount:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        percent_bps:
          type:
          - integer
          - 'null'
          minimum: 1
          maximum: 10000
        code:
          type:
          - string
          - 'null'
          minLength: 1
          maxLength: 512
          writeOnly: true
        expiry:
          $ref: '#/components/schemas/WalletExpiry'
        terms:
          $ref: '#/components/schemas/WalletTerms'
        status:
          type: string
          enum:
          - active
          - used
          - expired
          - archived
        source:
          const: user_entered
        value_origin:
          type: string
          enum:
          - purchased_value
          - existing_promotional_value
          - future_earned_value
          - unknown
        reminder_days:
          type: array
          items:
            type: integer
            minimum: 0
            maximum: 365
          minItems: 0
          maxItems: 10
          uniqueItems: true
        muted:
          type: boolean
      required:
      - retailer_id
      - kind
      - primary_value
      - amount
      - percent_bps
      - code
      - expiry
      - terms
      - status
      - source
      - value_origin
      - reminder_days
      - muted
      additionalProperties: false
      allOf:
      - if:
          properties:
            primary_value:
              const: amount
        then:
          properties:
            amount:
              $ref: '#/components/schemas/Money'
      - if:
          properties:
            primary_value:
              const: percent
        then:
          properties:
            percent_bps:
              type: integer
              minimum: 1
              maximum: 10000
      - if:
          properties:
            primary_value:
              const: code
        then:
          properties:
            code:
              type: string
              minLength: 1
              maxLength: 512
    WalletPatch:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - promotional_credit
          - gift_card
          - percentage_coupon
          - dollar_coupon
          - portal_credit
          - loyalty_reward
        primary_value:
          type: string
          enum:
          - amount
          - percent
          - code
        amount:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        percent_bps:
          type:
          - integer
          - 'null'
          minimum: 1
          maximum: 10000
        code:
          type:
          - string
          - 'null'
          minLength: 1
          maxLength: 512
          writeOnly: true
        expiry:
          $ref: '#/components/schemas/WalletExpiry'
        terms:
          $ref: '#/components/schemas/WalletTerms'
        status:
          type: string
          enum:
          - active
          - used
          - expired
          - archived
        value_origin:
          type: string
          enum:
          - purchased_value
          - existing_promotional_value
          - future_earned_value
          - unknown
        reminder_days:
          type: array
          items:
            type: integer
            minimum: 0
            maximum: 365
          minItems: 0
          maxItems: 10
          uniqueItems: true
        muted:
          type: boolean
      required:
      - expected_version
      additionalProperties: false
      minProperties: 2
    Wallet:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        version:
          type: integer
          minimum: 1
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - promotional_credit
          - gift_card
          - percentage_coupon
          - dollar_coupon
          - portal_credit
          - loyalty_reward
        primary_value:
          type: string
          enum:
          - amount
          - percent
          - code
        amount:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        percent_bps:
          type:
          - integer
          - 'null'
          minimum: 1
          maximum: 10000
        expiry:
          $ref: '#/components/schemas/WalletExpiry'
        terms:
          $ref: '#/components/schemas/WalletTerms'
        status:
          type: string
          enum:
          - active
          - used
          - expired
          - archived
        source:
          const: user_entered
        value_origin:
          type: string
          enum:
          - purchased_value
          - existing_promotional_value
          - future_earned_value
          - unknown
        reminder_days:
          type: array
          items:
            type: integer
            minimum: 0
            maximum: 365
          minItems: 0
          maxItems: 10
          uniqueItems: true
        muted:
          type: boolean
        has_code:
          type: boolean
        masked_code:
          type:
          - string
          - 'null'
          maxLength: 2048
        balance_verified:
          const: false
        reminder_schedule_revision:
          type: integer
          minimum: 1
          description: Changes only when scheduling semantics change; metadata edits
            retain delivered windows.
      required:
      - id
      - version
      - retailer_id
      - kind
      - primary_value
      - amount
      - percent_bps
      - expiry
      - terms
      - status
      - source
      - value_origin
      - reminder_days
      - muted
      - has_code
      - masked_code
      - balance_verified
      - reminder_schedule_revision
      additionalProperties: false
    RevealRequest:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
        action:
          type: string
          enum:
          - reveal
          - copy
      required:
      - expected_version
      - action
      additionalProperties: false
    RevealedSecret:
      type: object
      properties:
        wallet_item_id:
          type: string
          minLength: 1
          maxLength: 96
        code:
          type: string
          minLength: 1
          maxLength: 512
        expires_at:
          type: string
          format: date-time
        audit_event_id:
          type: string
          minLength: 1
          maxLength: 96
      required:
      - wallet_item_id
      - code
      - expires_at
      - audit_event_id
      additionalProperties: false
    OutcomeRequest:
      type: object
      properties:
        kind:
          type: string
          enum:
          - bought
          - skipped
          - useful
          - not_useful
        alert_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        confirmed_price:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        note:
          type: string
          maxLength: 2000
      required:
      - kind
      - alert_id
      - confirmed_price
      additionalProperties: false
    Outcome:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        watch_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - bought
          - skipped
          - useful
          - not_useful
        savings_state:
          type: string
          enum:
          - potential
          - user_confirmed
          - dismissed
          - not_applicable
        confirmed_price:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        created_at:
          type: string
          format: date-time
      required:
      - id
      - watch_id
      - kind
      - savings_state
      - confirmed_price
      - created_at
      additionalProperties: false
    Retailer:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        name:
          type: string
          minLength: 1
          maxLength: 256
        cohorts:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 256
          minItems: 0
          maxItems: 10
        price_stock_status:
          type: string
          enum:
          - unassessed
          - supported
          - degraded
          - manual_only
          - blocked
        sale_status:
          type: string
          enum:
          - unassessed
          - supported
          - degraded
          - blocked
        following:
          type: boolean
        membership_declared:
          type: boolean
        card_type_declared:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - id
      - name
      - cohorts
      - price_stock_status
      - sale_status
      - following
      - membership_declared
      - card_type_declared
      additionalProperties: false
    FollowRequest:
      type: object
      properties:
        following:
          type: boolean
        sale_delivery:
          type: string
          enum:
          - digest
          - immediate
          - muted
        expected_version:
          type: integer
          minimum: 0
      required:
      - following
      - sale_delivery
      - expected_version
      additionalProperties: false
    RetailerOffer:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        title:
          type: string
          minLength: 1
          maxLength: 256
        terms:
          type: string
          minLength: 1
          maxLength: 256
        start_at:
          type:
          - string
          - 'null'
          format: date-time
        end_at:
          type:
          - string
          - 'null'
          format: date-time
        last_verified_at:
          type: string
          format: date-time
        state:
          type: string
          enum:
          - upcoming
          - active
          - expired
          - uncertain
        source_ref:
          type: string
          minLength: 1
          maxLength: 96
        attribution_effect:
          type: string
          enum:
          - none_known
          - link_based
          - voucher_attributable
          - unknown
        destination_id:
          type: string
          minLength: 1
          maxLength: 96
      required:
      - id
      - retailer_id
      - title
      - terms
      - start_at
      - end_at
      - last_verified_at
      - state
      - source_ref
      - attribution_effect
      - destination_id
      additionalProperties: false
    Alert:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        type:
          type: string
          enum:
          - price
          - target
          - restock
          - retailer_sale
          - wallet_expiry
        watch_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        retailer_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        wallet_item_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        reasons:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 256
          minItems: 1
          maxItems: 10
        evidence_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 96
          minItems: 0
          maxItems: 10
        created_at:
          type: string
          format: date-time
        delivery_state:
          type: string
          enum:
          - pending
          - accepted
          - delivered
          - failed
          - unknown
          - superseded
        disclosure_required:
          type: boolean
      required:
      - id
      - type
      - watch_id
      - retailer_id
      - wallet_item_id
      - reasons
      - evidence_ids
      - created_at
      - delivery_state
      - disclosure_required
      additionalProperties: false
    OutboundRequest:
      type: object
      properties:
        watch_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        offer_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        alert_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        expected_version:
          type: integer
          minimum: 1
        disclosure_version:
          type: string
          minLength: 1
          maxLength: 96
        user_gesture_id:
          type: string
          minLength: 1
          maxLength: 96
        chosen_route:
          type: string
          enum:
          - retailer
          - source_creator
          - basket_affiliate
        current_benefit_ref:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - watch_id
      - offer_id
      - alert_id
      - expected_version
      - disclosure_version
      - user_gesture_id
      - chosen_route
      - current_benefit_ref
      additionalProperties: false
    OutboundRoute:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        url:
          type: string
          format: uri
          maxLength: 4096
        affiliate_applied:
          type: boolean
        disclosure:
          type: string
          minLength: 1
          maxLength: 256
        expires_at:
          type: string
          format: date-time
        requires_user_navigation:
          const: true
      required:
      - id
      - url
      - affiliate_applied
      - disclosure
      - expires_at
      - requires_user_navigation
      additionalProperties: false
    Preferences:
      type: object
      properties:
        version:
          type: integer
          minimum: 1
        timezone:
          type: string
          minLength: 1
          maxLength: 256
        locale:
          type: string
          minLength: 1
          maxLength: 256
        wishlist_sort:
          type: string
          enum:
          - recent
          - verified_drop
          - target_distance
          - retailer
          - stale
        email_enabled:
          type: boolean
        digest_local_hour:
          type: integer
          minimum: 0
          maximum: 23
        quiet_hours_start:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 23
        quiet_hours_end:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 23
      required:
      - version
      - timezone
      - locale
      - wishlist_sort
      - email_enabled
      - digest_local_hour
      - quiet_hours_start
      - quiet_hours_end
      additionalProperties: false
    PreferencesPatch:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
        timezone:
          type: string
          minLength: 1
          maxLength: 256
        locale:
          type: string
          minLength: 1
          maxLength: 256
        wishlist_sort:
          type: string
          enum:
          - recent
          - verified_drop
          - target_distance
          - retailer
          - stale
        email_enabled:
          type: boolean
        digest_local_hour:
          type: integer
          minimum: 0
          maximum: 23
        quiet_hours_start:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 23
        quiet_hours_end:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 23
      required:
      - expected_version
      additionalProperties: false
      minProperties: 2
    Operation:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        status:
          type: string
          enum:
          - accepted
          - running
          - succeeded
          - partial
          - blocked
          - failed
          - canceled
          - outcome_unknown
        reason:
          type:
          - string
          - 'null'
          maxLength: 2048
        created_at:
          type: string
          format: date-time
      required:
      - id
      - status
      - reason
      - created_at
      additionalProperties: false
    DeleteRequest:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
      required:
      - expected_version
      additionalProperties: false
    ExportStatus:
      type: object
      properties:
        status:
          type: string
          enum:
          - not_requested
          - pending
          - ready
          - expired
          - failed
        operation_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        download_url:
          type:
          - string
          - 'null'
          maxLength: 2048
        expires_at:
          type:
          - string
          - 'null'
          format: date-time
      required:
      - status
      - operation_id
      - download_url
      - expires_at
      additionalProperties: false
    WatchPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Watch'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    WalletPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Wallet'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    AlertPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Alert'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    RetailerPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Retailer'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    RetailerOfferPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/RetailerOffer'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    ObservationPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Observation'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    OperatorSourceHealth:
      type: object
      properties:
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        capability:
          type: string
          enum:
          - price
          - stock
          - sales
          - alerts
        status:
          type: string
          enum:
          - unassessed
          - supported
          - degraded
          - paused
          - blocked
        due_windows:
          type: integer
          minimum: 0
        attempted_windows:
          type: integer
          minimum: 0
        accepted_windows:
          type: integer
          minimum: 0
        blocked_windows:
          type: integer
          minimum: 0
        quarantined_windows:
          type: integer
          minimum: 0
        stale_contexts:
          type: integer
          minimum: 0
        last_accepted_at:
          type:
          - string
          - 'null'
          format: date-time
        as_of:
          type: string
          format: date-time
        revision:
          type: integer
          minimum: 1
      required:
      - retailer_id
      - capability
      - status
      - due_windows
      - attempted_windows
      - accepted_windows
      - blocked_windows
      - quarantined_windows
      - stale_contexts
      - last_accepted_at
      - as_of
      - revision
      additionalProperties: false
    OperatorSourceHealthPage:
      type: object
      properties:
        items:
          type: array
          maxItems: 100
          items:
            $ref: '#/components/schemas/OperatorSourceHealth'
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    SourceControlRequest:
      type: object
      properties:
        action:
          type: string
          enum:
          - pause
          - resume
        capabilities:
          type: array
          minItems: 1
          uniqueItems: true
          items:
            type: string
            enum:
            - price
            - stock
            - sales
            - alerts
        expected_version:
          type: integer
          minimum: 1
        reason:
          type: string
          minLength: 10
          maxLength: 1000
        qualification_ref:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - action
      - capabilities
      - expected_version
      - reason
      - qualification_ref
      additionalProperties: false
      allOf:
      - if:
          properties:
            action:
              const: resume
        then:
          properties:
            qualification_ref:
              type: string
              minLength: 1
              maxLength: 96
    ObservationCorrectionRequest:
      type: object
      properties:
        action:
          type: string
          enum:
          - invalidate
          - replace
        expected_context_version:
          type: integer
          minimum: 1
        reason:
          type: string
          minLength: 10
          maxLength: 1000
        evidence_ref:
          type: string
          minLength: 1
          maxLength: 96
        replacement:
          oneOf:
          - type: 'null'
          - type: object
            properties:
              price:
                $ref: '#/components/schemas/Money'
              stock:
                type: string
                enum:
                - in_stock
                - out_of_stock
                - preorder
                - backorder
                - unknown
              observed_at:
                type: string
                format: date-time
              local_variant_id:
                type: string
                minLength: 1
                maxLength: 96
            required:
            - price
            - stock
            - observed_at
            - local_variant_id
            additionalProperties: false
      required:
      - action
      - expected_context_version
      - reason
      - evidence_ref
      - replacement
      additionalProperties: false
      allOf:
      - if:
          properties:
            action:
              const: replace
        then:
          properties:
            replacement:
              type: object
        else:
          properties:
            replacement:
              type: 'null'
    OperatorReviewCase:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - extraction
          - variant
          - promotion
          - delivery
          - privacy
          - source_access
        status:
          type: string
          enum:
          - open
          - investigating
          - blocked
          - resolved
        summary_redacted:
          type: string
          maxLength: 1000
        opened_at:
          type: string
          format: date-time
        updated_at:
          type: string
          format: date-time
      required:
      - id
      - retailer_id
      - kind
      - status
      - summary_redacted
      - opened_at
      - updated_at
      additionalProperties: false
    OperatorReviewPage:
      type: object
      properties:
        items:
          type: array
          maxItems: 100
          items:
            $ref: '#/components/schemas/OperatorReviewCase'
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    AlertSuppressionRequest:
      type: object
      properties:
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        event_types:
          type: array
          minItems: 1
          uniqueItems: true
          items:
            type: string
            enum:
            - price_drop
            - target
            - restock
            - retailer_sale
        reason:
          type: string
          minLength: 10
          maxLength: 1000
        expected_policy_version:
          type: integer
          minimum: 1
        until:
          type: string
          format: date-time
      required:
      - retailer_id
      - event_types
      - reason
      - expected_policy_version
      - until
      additionalProperties: false
  securitySchemes:
    sessionCookie:
      type: apiKey
      in: cookie
      name: basket_session
    accessToken:
      type: http
      scheme: bearer
    operatorToken:
      type: http
      scheme: bearer
      description: Operator session issued after separate role authorization; enforce
        role and scope server-side. A shopper accessToken is insufficient.
````
<!-- FILE-END: contracts/v1/openapi.yaml -->

## Native source: contracts/v1/adapter.interface.ts

<!-- FILE-BEGIN: contracts/v1/adapter.interface.ts SHA256: cb2846cc365581e3ffa6de4619490153d5e1ac641d58a7a0a4b8adc11cddda97 -->
````typescript
/** Basket V1 contract only: no network, secrets or production implementation. */
export type Capability = 'price' | 'stock' | 'promotions' | 'capture';
export type Quality = 'high' | 'medium' | 'low';
export interface CaptureContext {
  readonly retailerId: string;
  readonly selectedVariant: Readonly<Record<string, string>>;
  readonly publicAudience: boolean;
  readonly market: string;
  readonly policyVersion: string;
}
export interface PermittedDocument {
  readonly url: string;
  readonly body: string;
  readonly contentType: string;
  readonly capturedAt: string;
  readonly evidenceRef: string;
}
export interface ObservationDraft {
  readonly retailerId: string;
  readonly retailerProductKey: string;
  readonly retailerVariantKey: string | null;
  readonly selection: Readonly<Record<string, string>>;
  readonly priceMinor: number | null;
  readonly currency: string | null;
  readonly stock: 'in_stock' | 'out_of_stock' | 'preorder' | 'backorder' | 'unknown';
  readonly assertions: readonly {field: string; sourceLocation: string; rawValue: string}[];
}
export type ValidationResult =
  | { readonly accepted: true; readonly quality: Quality; readonly reasons: readonly string[] }
  | { readonly accepted: false; readonly reasons: readonly string[]; readonly needs: 'recheck' | 'variant' | 'review' };
export interface RetailerAdapter {
  readonly id: string;
  readonly revision: string;
  canHandle(url: URL): boolean;
  canonicalize(url: URL, capture: CaptureContext): {url: URL; preservedSelection: Readonly<Record<string,string>>};
  extract(document: PermittedDocument, context: CaptureContext): ObservationDraft;
  validate(draft: ObservationDraft, context: CaptureContext): ValidationResult;
  healthCheck(): {capabilities: readonly Capability[]; fixtureRevision: string; exclusions: readonly string[]};
}
// Network access, redirect execution, rights, KMS, retries, budgets, publication,
// confidence policy and rollout remain the acquisition service's responsibilities.
````
<!-- FILE-END: contracts/v1/adapter.interface.ts -->

## Native source: db/v1/001_foundation.reference.sql

<!-- FILE-BEGIN: db/v1/001_foundation.reference.sql SHA256: 05303ecbde72b7be0fca015aae649c989eb49e862da32f3dcaf4d7eaed22aad2 -->
````sql
-- Basket V1 reference bootstrap. NOT EXECUTED OR MIGRATION-QUALIFIED.
-- Alternative to ../001_core.reference.sql, NOT its successor. Run only in a new
-- disposable qualification database after review. Application roles/grants, KMS,
-- auth/session setup, partitioning and online deployment remain implementation work.
BEGIN;
CREATE SCHEMA basket_v1;
SET search_path = basket_v1, public;
CREATE TABLE account (
 id uuid PRIMARY KEY, email_ciphertext bytea NOT NULL, timezone text NOT NULL,
 locale text NOT NULL DEFAULT 'en-US', version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 state text NOT NULL CHECK(state IN ('active','deleting','deleted')), created_at timestamptz NOT NULL
);
CREATE TABLE retailer (
 id uuid PRIMARY KEY, name text NOT NULL, candidate_domains jsonb NOT NULL,
 price_stock_status text NOT NULL CHECK(price_stock_status IN ('unassessed','supported','degraded','manual_only','blocked')),
 sale_status text NOT NULL, policy_version text, qualification_ref text, version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE source_policy (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 version bigint NOT NULL CHECK(version>0), methods jsonb NOT NULL, permitted_uses jsonb NOT NULL,
 retention_days integer NOT NULL CHECK(retention_days>=0), expires_at timestamptz,
 authority_ref text NOT NULL, UNIQUE(retailer_id,version)
);
CREATE TABLE retailer_product (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 retailer_product_key text NOT NULL, canonical_url text NOT NULL, title text NOT NULL,
 brand text, identifier_assertions jsonb NOT NULL DEFAULT '[]', version bigint NOT NULL CHECK(version>0),
 UNIQUE(retailer_id,retailer_product_key), UNIQUE(id,retailer_id)
);
-- No global product key, GTIN uniqueness or cross-retailer identity assignment in V1.
CREATE TABLE retailer_variant (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL, product_id uuid NOT NULL,
 normalized_variant_key text NOT NULL, raw_selection jsonb NOT NULL,
 normalized_selection jsonb NOT NULL, variant_url text, version bigint NOT NULL CHECK(version>0),
 FOREIGN KEY(product_id,retailer_id) REFERENCES retailer_product(id,retailer_id),
 UNIQUE(product_id,normalized_variant_key), UNIQUE(id,retailer_id)
);
CREATE TABLE capture (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 original_url_ciphertext bytea NOT NULL, source_type text NOT NULL,
 sanitized_hops jsonb NOT NULL DEFAULT '[]', status text NOT NULL,
 selected_variant jsonb NOT NULL, local_variant_id uuid REFERENCES retailer_variant,
 manual_title text, failure_code text, version bigint NOT NULL CHECK(version>0),
 created_at timestamptz NOT NULL, UNIQUE(id,owner_id)
);
CREATE TABLE watch (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 capture_id uuid NOT NULL, local_variant_id uuid REFERENCES retailer_variant,
 rule jsonb NOT NULL, rule_version bigint NOT NULL CHECK(rule_version>0),
 lifecycle text NOT NULL CHECK(lifecycle IN ('active','paused','archived','bought','not_interested','deleted')),
 tracking text NOT NULL CHECK(tracking IN ('confirmed','needs_confirmation','manual_only','removed')),
 baseline_minor bigint CHECK(baseline_minor>=0), alert_floor_minor bigint CHECK(alert_floor_minor>=0),
 currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), notes text,
 version bigint NOT NULL CHECK(version>0), created_at timestamptz NOT NULL,
 FOREIGN KEY(capture_id,owner_id) REFERENCES capture(id,owner_id), UNIQUE(id,owner_id),
 CHECK(tracking<>'confirmed' OR local_variant_id IS NOT NULL)
);
CREATE UNIQUE INDEX active_local_watch_unique ON watch(owner_id,local_variant_id)
 WHERE local_variant_id IS NOT NULL AND lifecycle IN ('active','paused');
CREATE TABLE check_window (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES retailer_variant,
 context_fingerprint text NOT NULL, due_at timestamptz NOT NULL, deadline_at timestamptz NOT NULL,
 status text NOT NULL CHECK(status IN ('due','leased','succeeded','failed','blocked','missed')),
 policy_id uuid NOT NULL REFERENCES source_policy, attempt_count integer NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
 UNIQUE(local_variant_id,context_fingerprint,due_at), CHECK(deadline_at>=due_at)
);
CREATE TABLE check_attempt (
 id uuid PRIMARY KEY, window_id uuid NOT NULL REFERENCES check_window,
 attempt_number integer NOT NULL CHECK(attempt_number>0), started_at timestamptz NOT NULL,
 completed_at timestamptz, method text NOT NULL, result text NOT NULL,
 error_code text, evidence_ref text, cost_units jsonb NOT NULL DEFAULT '{}',
 UNIQUE(window_id,attempt_number)
);
CREATE TABLE observation (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES retailer_variant,
 window_id uuid REFERENCES check_window, attempt_id uuid REFERENCES check_attempt,
 observed_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
 price_minor bigint CHECK(price_minor>=0), currency char(3) CHECK(currency ~ '^[A-Z]{3}$'),
 stock text NOT NULL CHECK(stock IN ('in_stock','out_of_stock','preorder','backorder','unknown')),
 method text NOT NULL, quality_class text NOT NULL CHECK(quality_class IN ('high','medium','low')),
 decision text NOT NULL CHECK(decision IN ('accepted','quarantined','rejected')),
 variant_confirmed boolean NOT NULL, context_fingerprint text NOT NULL,
 extractor_version text NOT NULL, policy_id uuid NOT NULL REFERENCES source_policy,
 audience text NOT NULL CHECK(audience IN ('public','private')),
 owner_id uuid REFERENCES account, evidence_ref text NOT NULL, supersedes uuid REFERENCES observation,
 receipt_key text NOT NULL UNIQUE,
 CHECK(audience<>'private' OR owner_id IS NOT NULL),
 CHECK(decision<>'accepted' OR (price_minor IS NOT NULL AND currency IS NOT NULL AND variant_confirmed))
);
CREATE INDEX observation_history ON observation(local_variant_id,observed_at DESC);
CREATE TABLE source_health (
 local_variant_id uuid PRIMARY KEY REFERENCES retailer_variant,
 last_accepted_observation uuid REFERENCES observation, last_success_at timestamptz,
 consecutive_failures integer NOT NULL DEFAULT 0 CHECK(consecutive_failures>=0), version bigint NOT NULL
);
CREATE TABLE alert_episode (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 watch_id uuid, rule_version bigint, type text NOT NULL, event_key text NOT NULL,
 evidence_ids jsonb NOT NULL, reasons jsonb NOT NULL, created_at timestamptz NOT NULL,
 FOREIGN KEY(watch_id,owner_id) REFERENCES watch(id,owner_id),
 UNIQUE(owner_id,event_key), UNIQUE(id,owner_id)
);
CREATE TABLE notification_outbox (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 episode_id uuid NOT NULL, channel text NOT NULL, delivery_key text NOT NULL UNIQUE,
 state text NOT NULL CHECK(state IN ('pending','accepted','delivered','failed','unknown','superseded')),
 next_attempt_at timestamptz, provider_message_id text, attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0),
 redacted_payload jsonb NOT NULL, FOREIGN KEY(episode_id,owner_id) REFERENCES alert_episode(id,owner_id)
);
CREATE TABLE wallet_item (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, retailer_id uuid NOT NULL REFERENCES retailer,
 kind text NOT NULL, primary_value text NOT NULL CHECK(primary_value IN ('amount','percent','code')),
 amount_minor bigint CHECK(amount_minor>=0), currency char(3) CHECK(currency ~ '^[A-Z]{3}$'),
 percent_bps integer CHECK(percent_bps BETWEEN 1 AND 10000), has_code boolean NOT NULL,
 expiry_precision text NOT NULL CHECK(expiry_precision IN ('instant','date','unknown')),
 expiry_instant timestamptz, expiry_date date, expiry_timezone text, timezone_assumed boolean NOT NULL,
 terms jsonb NOT NULL, status text NOT NULL CHECK(status IN ('active','used','expired','archived')),
 source text NOT NULL CHECK(source='user_entered'), value_origin text NOT NULL,
 reminder_days jsonb NOT NULL, muted boolean NOT NULL, version bigint NOT NULL CHECK(version>0),
 reminder_schedule_revision bigint NOT NULL DEFAULT 1 CHECK(reminder_schedule_revision>0),
 created_at timestamptz NOT NULL, UNIQUE(id,owner_id),
 CHECK(primary_value<>'amount' OR (amount_minor IS NOT NULL AND currency IS NOT NULL)),
 CHECK(primary_value<>'percent' OR percent_bps IS NOT NULL),
 CHECK(primary_value<>'code' OR has_code),
 CHECK((expiry_precision='unknown' AND expiry_instant IS NULL AND expiry_date IS NULL)
 OR (expiry_precision='instant' AND expiry_instant IS NOT NULL AND expiry_date IS NULL)
 OR (expiry_precision='date' AND expiry_date IS NOT NULL AND expiry_timezone IS NOT NULL AND expiry_instant IS NULL))
);
-- Wallet code never appears in wallet_item or ordinary DTOs. Dedicated vault service only.
CREATE TABLE wallet_secret (
 wallet_item_id uuid PRIMARY KEY, owner_id uuid NOT NULL, ciphertext bytea NOT NULL,
 kms_key_version text NOT NULL, masked_suffix text, version bigint NOT NULL CHECK(version>0),
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE
);
CREATE TABLE wallet_revision (
 id uuid PRIMARY KEY, wallet_item_id uuid NOT NULL, owner_id uuid NOT NULL,
 version bigint NOT NULL, redacted_snapshot jsonb NOT NULL, changed_at timestamptz NOT NULL,
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE,
 UNIQUE(wallet_item_id,version)
);
CREATE TABLE wallet_reminder (
 id uuid PRIMARY KEY, wallet_item_id uuid NOT NULL, owner_id uuid NOT NULL,
 item_version bigint NOT NULL, schedule_revision bigint NOT NULL CHECK(schedule_revision>0), window_days integer NOT NULL CHECK(window_days>=0),
 channel text NOT NULL, reminder_at timestamptz NOT NULL, state text NOT NULL,
 dedup_key text NOT NULL UNIQUE, episode_id uuid REFERENCES alert_episode,
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE,
 UNIQUE(wallet_item_id,schedule_revision,window_days,channel)
);
-- Metadata-only edits increment item_version but preserve the schedule revision and sent windows.
CREATE TABLE retailer_follow (
 owner_id uuid NOT NULL REFERENCES account, retailer_id uuid NOT NULL REFERENCES retailer,
 following boolean NOT NULL, sale_delivery text NOT NULL, membership_declared boolean NOT NULL,
 card_type_declared text, version bigint NOT NULL CHECK(version>=0), PRIMARY KEY(owner_id,retailer_id)
);
CREATE TABLE retailer_offer (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer, logical_event_key text NOT NULL,
 title text NOT NULL, original_terms text NOT NULL, start_at timestamptz, end_at timestamptz,
 regions jsonb NOT NULL, attribution_effect text NOT NULL, destination_ref text NOT NULL,
 last_verified_at timestamptz NOT NULL, state text NOT NULL, UNIQUE(retailer_id,logical_event_key),
 CHECK(end_at IS NULL OR start_at IS NULL OR end_at>=start_at)
);
CREATE TABLE offer_source_assertion (
 id uuid PRIMARY KEY, retailer_offer_id uuid NOT NULL REFERENCES retailer_offer,
 source_id text NOT NULL, source_offer_id text NOT NULL, source_revision text NOT NULL,
 policy_id uuid NOT NULL REFERENCES source_policy, payload jsonb NOT NULL,
 UNIQUE(source_id,source_offer_id,source_revision)
);
CREATE TABLE outcome (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, watch_id uuid NOT NULL,
 alert_id uuid, kind text NOT NULL, confirmed_price_minor bigint CHECK(confirmed_price_minor>=0),
 currency char(3), created_at timestamptz NOT NULL,
 FOREIGN KEY(watch_id,owner_id) REFERENCES watch(id,owner_id),
 FOREIGN KEY(alert_id,owner_id) REFERENCES alert_episode(id,owner_id), UNIQUE(id,owner_id)
);
CREATE TABLE savings_entry (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, outcome_id uuid NOT NULL,
 baseline_ref text NOT NULL, baseline_minor bigint, action_minor bigint, currency char(3),
 state text NOT NULL CHECK(state IN ('potential','user_confirmed','dismissed')),
 value_origin_ref text, created_at timestamptz NOT NULL,
 FOREIGN KEY(outcome_id,owner_id) REFERENCES outcome(id,owner_id)
);
CREATE TABLE outbound_action (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, request_hash text NOT NULL,
 idempotency_key text NOT NULL, disclosure_version text NOT NULL, user_gesture_id text NOT NULL,
 benefit_ref text, agreement_ref text, affiliate_applied boolean NOT NULL,
 destination_ref text NOT NULL, route_kind text NOT NULL, created_at timestamptz NOT NULL,
 UNIQUE(owner_id,idempotency_key), CHECK(NOT affiliate_applied OR (benefit_ref IS NOT NULL AND agreement_ref IS NOT NULL))
);
CREATE TABLE operation (
 id uuid PRIMARY KEY, owner_id uuid REFERENCES account, type text NOT NULL, state text NOT NULL,
 request_hash text NOT NULL, idempotency_key text NOT NULL, result_ref text,
 created_at timestamptz NOT NULL, UNIQUE(owner_id,type,idempotency_key)
);
CREATE TABLE user_preferences (
 owner_id uuid PRIMARY KEY REFERENCES account, settings jsonb NOT NULL, version bigint NOT NULL CHECK(version>0)
);
-- Operator tables are not exposed to ordinary account clients. Production role grants
-- and integration tests remain required; no anonymous/direct database access is assumed.
CREATE TABLE operator_grant (
 actor_id uuid NOT NULL REFERENCES account, role text NOT NULL,
 expires_at timestamptz, granted_by uuid NOT NULL REFERENCES account,
 PRIMARY KEY(actor_id,role)
);
CREATE TABLE source_control (
 retailer_id uuid NOT NULL REFERENCES retailer, capability text NOT NULL,
 paused boolean NOT NULL, version bigint NOT NULL CHECK(version>0),
 reason text NOT NULL, qualification_ref text, changed_by uuid NOT NULL REFERENCES account,
 changed_at timestamptz NOT NULL, PRIMARY KEY(retailer_id,capability)
);
CREATE TABLE operator_review_case (
 id uuid PRIMARY KEY, retailer_id uuid REFERENCES retailer,
 kind text NOT NULL, state text NOT NULL, summary_redacted text NOT NULL,
 assigned_actor uuid REFERENCES account, opened_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE TABLE alert_suppression (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 event_types jsonb NOT NULL, reason text NOT NULL, until_at timestamptz NOT NULL,
 policy_version bigint NOT NULL CHECK(policy_version>0), created_by uuid NOT NULL REFERENCES account,
 created_at timestamptz NOT NULL, CHECK(until_at>created_at)
);
CREATE TABLE audit_event (
 id uuid PRIMARY KEY, actor_id uuid, subject_owner_id uuid, action text NOT NULL,
 resource_ref text NOT NULL, reason text, redacted_metadata jsonb NOT NULL, occurred_at timestamptz NOT NULL
);
CREATE TABLE privacy_request (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, kind text NOT NULL,
 status text NOT NULL, manifest jsonb NOT NULL, requested_at timestamptz NOT NULL
);
CREATE TABLE deletion_tombstone (
 id uuid PRIMARY KEY, pseudonymous_subject_ref text NOT NULL, scope text NOT NULL,
 effective_at timestamptz NOT NULL, restore_enforcement_ref text NOT NULL
);
CREATE TABLE job (
 id uuid PRIMARY KEY, operation text NOT NULL, work_key text NOT NULL UNIQUE,
 redacted_input jsonb NOT NULL, state text NOT NULL, due_at timestamptz NOT NULL,
 lease_owner text, lease_until timestamptz, attempts integer NOT NULL CHECK(attempts>=0),
 budget_ref text NOT NULL, release_manifest_hash text NOT NULL
);
CREATE FUNCTION immutable_observation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Observation updates forbidden; append a correction receipt'; END $$;
CREATE TRIGGER observation_no_update BEFORE UPDATE ON observation
 FOR EACH ROW EXECUTE FUNCTION immutable_observation();
-- SELECT/DELETE retention authority must be configured separately. Application roles
-- must NOT be schema owners or BYPASSRLS; workers require purpose-limited roles.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['capture','watch','alert_episode','notification_outbox','wallet_item',
 'wallet_secret','wallet_revision','wallet_reminder','retailer_follow','outcome','savings_entry',
 'outbound_action','operation','user_preferences','privacy_request'] LOOP
  EXECUTE format('ALTER TABLE basket_v1.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE basket_v1.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY owner_isolation ON basket_v1.%I USING (owner_id = nullif(current_setting(''app.user_id'',true),'''')::uuid) WITH CHECK (owner_id = nullif(current_setting(''app.user_id'',true),'''')::uuid)',t);
 END LOOP;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA basket_v1 FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA basket_v1 FROM PUBLIC;
COMMIT;
````
<!-- FILE-END: db/v1/001_foundation.reference.sql -->

## Native source: db/v2/002_identity_bridge.reference.sql

<!-- FILE-BEGIN: db/v2/002_identity_bridge.reference.sql SHA256: 5e3894d0ae6ba7a8c9f9c635deac09a71919da66c08977c397b272228410c9c7 -->
````sql
-- Basket V2 additive identity bridge. NOT EXECUTED.
-- Requires reviewed V1 bootstrap, NOT the legacy full-target DDL.
-- Run only in Q-V2 or approved V2; no hidden V1 clustering.
BEGIN;
CREATE SCHEMA basket_v2;
CREATE TABLE basket_v2.product_model (
 id uuid PRIMARY KEY, brand text, model_key text NOT NULL, category_profile_version text NOT NULL,
 identity_attributes jsonb NOT NULL, version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE basket_v2.canonical_variant (
 id uuid PRIMARY KEY, model_id uuid NOT NULL REFERENCES basket_v2.product_model,
 valid_configuration jsonb NOT NULL, variant_key text NOT NULL,
 UNIQUE(model_id,variant_key)
);
CREATE TABLE basket_v2.variant_assignment (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES basket_v1.retailer_variant,
 canonical_variant_id uuid NOT NULL REFERENCES basket_v2.canonical_variant,
 valid_from timestamptz NOT NULL, valid_to timestamptz, evidence_refs jsonb NOT NULL,
 resolver_version text NOT NULL, decision_actor text NOT NULL, supersedes uuid,
 CHECK(valid_to IS NULL OR valid_to>valid_from)
);
CREATE UNIQUE INDEX one_current_assignment ON basket_v2.variant_assignment(local_variant_id)
 WHERE valid_to IS NULL;
CREATE TABLE basket_v2.matched_watch (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES basket_v1.account,
 local_watch_id uuid NOT NULL, canonical_variant_id uuid NOT NULL REFERENCES basket_v2.canonical_variant,
 activation_at timestamptz NOT NULL, explicit_consent_ref text NOT NULL,
 baseline_evidence jsonb NOT NULL, rule_version bigint NOT NULL CHECK(rule_version>0),
 FOREIGN KEY(local_watch_id,owner_id) REFERENCES basket_v1.watch(id,owner_id)
);
ALTER TABLE basket_v2.matched_watch ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v2.matched_watch FORCE ROW LEVEL SECURITY;
CREATE POLICY matched_owner ON basket_v2.matched_watch
 USING(owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK(owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
REVOKE ALL ON ALL TABLES IN SCHEMA basket_v2 FROM PUBLIC;
COMMIT;
-- No UPDATE to basket_v1.observation/watch IDs. Rollback disables V2 dispatch and
-- drops/rebuilds V2 projections only after retaining assignment/audit evidence.
````
<!-- FILE-END: db/v2/002_identity_bridge.reference.sql -->

## Native source: contracts/openapi.yaml

<!-- FILE-BEGIN: contracts/openapi.yaml SHA256: 577a599dd99864a4dc6196220f3c82aaa8c460131abca03b8b005744db5035eb -->
````yaml
openapi: 3.1.0
info:
  title: Basket — Full-target interface inventory (NOT V1 runtime)
  version: 1.1-design
  description: Target reference only. V1 runtime is contracts/v1/openapi.json. /v1
    here is legacy API versioning, not the Basket product release.
servers:
- url: https://api.shopping-home.invalid
security:
- oauth: []
paths:
  /v1/intakes:
    post:
      operationId: createIntake
      summary: createIntake
      security:
      - oauth:
        - workspace:write
      responses:
        '202':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/IntakeRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/operations/{id}:
    get:
      operationId: getOperation
      summary: getOperation
      security:
      - oauth:
        - workspace:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/search:
    post:
      operationId: search
      summary: search
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/SearchResponse'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SearchIntent'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/products/{id}:
    get:
      operationId: getProduct
      summary: getProduct
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Product'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/products/{id}/offers:
    get:
      operationId: getProductOffers
      summary: getProductOffers
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/OfferSummary'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/quotes:
    post:
      operationId: createQuote
      summary: createQuote
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Quote'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/QuoteRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/quotes/{id}:
    get:
      operationId: getQuote
      summary: getQuote
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Quote'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/baskets/plan:
    post:
      operationId: planBasket
      summary: planBasket
      security:
      - oauth:
        - workspace:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/BasketPlan'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/BasketPlanRequest'
      x-capability-gated: true
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/saves:
    post:
      operationId: createSave
      summary: createSave
      security:
      - oauth:
        - workspace:write
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/SavedItem'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SaveRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/projects:
    post:
      operationId: createProject
      summary: createProject
      security:
      - oauth:
        - workspace:write
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Project'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ProjectRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/projects/{id}:
    patch:
      operationId: updateProject
      summary: updateProject
      security:
      - oauth:
        - workspace:write
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Project'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ProjectUpdate'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/watches:
    post:
      operationId: createWatch
      summary: createWatch
      security:
      - oauth:
        - workspace:write
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WatchRule'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WatchCreate'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/watches/{id}:
    patch:
      operationId: updateWatch
      summary: updateWatch
      security:
      - oauth:
        - workspace:write
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WatchRule'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WatchUpdate'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/changes:
    get:
      operationId: getChanges
      summary: getChanges
      security:
      - oauth:
        - workspace:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ChangeFeed'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/products/{id}/history:
    get:
      operationId: getHistory
      summary: getHistory
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/History'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/forecasts:
    post:
      operationId: createForecast
      summary: createForecast
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Forecast'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ForecastRequest'
      x-capability-gated: true
      x-product-release: EXT-INTELLIGENCE
      x-v1-runtime-enabled: false
  /v1/referrals:
    post:
      operationId: createReferral
      summary: createReferral
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Referral'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ReferralRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/orders/{id}:
    get:
      operationId: getOrder
      summary: getOrder
      security:
      - oauth:
        - workspace:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: EXT-EXECUTION
      x-v1-runtime-enabled: false
  /v1/purchase-intents:
    post:
      operationId: createPurchaseIntent
      summary: createPurchaseIntent
      security:
      - oauth:
        - purchase:prepare
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PurchaseIntent'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/PurchaseIntentRequest'
      x-capability-gated: true
      x-product-release: EXT-EXECUTION
      x-v1-runtime-enabled: false
  /v1/approvals:
    post:
      operationId: createApproval
      summary: createApproval
      security:
      - oauth:
        - purchase:execute
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Approval'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ApprovalRequest'
      x-capability-gated: true
      x-product-release: EXT-EXECUTION
      x-v1-runtime-enabled: false
  /v1/purchase-intents/{id}/execute:
    post:
      operationId: executePurchase
      summary: executePurchase
      security:
      - oauth:
        - purchase:execute
      responses:
        '202':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ExecuteRequest'
      x-capability-gated: true
      x-product-release: EXT-EXECUTION
      x-v1-runtime-enabled: false
  /v1/capabilities:
    get:
      operationId: getCapabilities
      summary: getCapabilities
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Capabilities'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/privacy-requests:
    post:
      operationId: createPrivacyRequest
      summary: createPrivacyRequest
      security:
      - oauth:
        - privacy:manage
      responses:
        '202':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/PrivacyRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/source-health:
    get:
      operationId: getSourceHealth
      summary: getSourceHealth
      security:
      - oauth:
        - operations:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/SourceHealth'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/routes/evaluate:
    post:
      operationId: evaluateRoutes
      summary: Evaluate normalized purchase routes and return a compressed decision
        set
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/RouteEvaluationRequest'
      responses:
        '200':
          description: Normalized route evaluation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RouteEvaluation'
        '400':
          description: Invalid or unsupported route request
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
components:
  schemas:
    Money:
      type: object
      additionalProperties: false
      properties:
        amount_minor:
          type: integer
          minimum: 0
        currency:
          type: string
          pattern: ^[A-Z]{3}$
      required:
      - amount_minor
      - currency
    SourcePolicy:
      type: object
      additionalProperties: false
      properties:
        policy_id:
          type: string
          minLength: 1
          maxLength: 160
        version:
          type: integer
          minimum: 1
        source_id:
          type: string
          minLength: 1
          maxLength: 160
        starts_at:
          type: string
          format: date-time
        valid_until:
          type: string
          format: date-time
        audience:
          type: string
          enum:
          - public
          - user
          - workspace
        allowed_methods:
          type: array
          items:
            type: string
            enum:
            - feed
            - api
            - http
            - browser
            - user_capture
        allowed_uses:
          type: array
          items:
            type: string
            enum:
            - acquire
            - display
            - history
            - export
            - train
        field_allowlist:
          type: array
          items:
            type: string
            minLength: 1
        retention_days:
          type: integer
          minimum: 0
        approval_reference:
          type: string
          minLength: 1
          maxLength: 160
        status:
          type: string
          enum:
          - active
          - expired
          - withdrawn
          - unresolved
      required:
      - policy_id
      - version
      - source_id
      - starts_at
      - valid_until
      - audience
      - allowed_methods
      - allowed_uses
      - field_allowlist
      - retention_days
      - approval_reference
      - status
    Observation:
      type: object
      additionalProperties: false
      properties:
        observation_id:
          type: string
          minLength: 1
          maxLength: 160
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        source_id:
          type: string
          minLength: 1
          maxLength: 160
        policy_id:
          type: string
          minLength: 1
          maxLength: 160
        policy_version:
          type: integer
          minimum: 1
        source_event_key:
          type: string
          minLength: 1
          maxLength: 160
        observed_at:
          type: string
          format: date-time
        received_at:
          type: string
          format: date-time
        extractor_version:
          type: string
          minLength: 1
          maxLength: 160
        audience:
          type: string
          enum:
          - public
          - user
          - workspace
        owner_id:
          type:
          - string
          - 'null'
        variant_id:
          type:
          - string
          - 'null'
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        unit_price_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        availability:
          type: string
          enum:
          - in_stock
          - out_of_stock
          - preorder
          - backorder
          - unknown
        quantity_basis:
          type: integer
          minimum: 1
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        conflicts:
          type: array
          items:
            type: string
        workspace_id:
          type:
          - string
          - 'null'
      required:
      - observation_id
      - offer_id
      - source_id
      - policy_id
      - policy_version
      - source_event_key
      - observed_at
      - received_at
      - extractor_version
      - audience
      - owner_id
      - variant_id
      - seller_id
      - currency
      - unit_price_minor
      - availability
      - quantity_basis
      - evidence_refs
      - conflicts
      - workspace_id
      description: An immutable observation. Null is unknown, never zero. Audience-specific
        ownership is enforced by service logic.
      allOf:
      - if:
          properties:
            audience:
              const: user
        then:
          properties:
            owner_id:
              type: string
              minLength: 1
      - if:
          properties:
            audience:
              const: workspace
        then:
          properties:
            workspace_id:
              type: string
              minLength: 1
    QuoteComponent:
      type: object
      additionalProperties: false
      properties:
        kind:
          type: string
          enum:
          - item
          - discount
          - shipping
          - fee
          - tax
          - cashback
          - tender
          - points
        amount_minor:
          type:
          - integer
          - 'null'
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        certainty:
          type: string
          enum:
          - verified
          - estimated
          - conditional
          - unknown
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        description:
          type: string
          maxLength: 500
      required:
      - kind
      - amount_minor
      - currency
      - certainty
      - evidence_refs
      - description
    Quote:
      type: object
      additionalProperties: false
      properties:
        quote_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_hash:
          type: string
          minLength: 1
          maxLength: 160
        offer_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        variant_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        seller_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        cash_due_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        conditional_return_minor:
          type: integer
          minimum: 0
        completeness:
          type: string
          enum:
          - complete
          - estimated
          - incomplete
        components:
          type: array
          items:
            $ref: '#/components/schemas/QuoteComponent'
          minItems: 1
        created_at:
          type: string
          format: date-time
        expires_at:
          type: string
          format: date-time
        calculation_version:
          type: string
          minLength: 1
          maxLength: 160
        audience:
          type: string
          enum:
          - public
          - user
          - workspace
        owner_id:
          type:
          - string
          - 'null'
        unknown_fields:
          type: array
          items:
            type: string
        conditions:
          type: array
          items:
            type: string
        lines:
          type: array
          minItems: 1
          items:
            $ref: '#/components/schemas/QuoteLine'
        workspace_id:
          type:
          - string
          - 'null'
      required:
      - quote_id
      - quote_hash
      - offer_ids
      - variant_ids
      - seller_ids
      - currency
      - cash_due_minor
      - conditional_return_minor
      - completeness
      - components
      - created_at
      - expires_at
      - calculation_version
      - audience
      - owner_id
      - unknown_fields
      - conditions
      - lines
      - workspace_id
      allOf:
      - if:
          properties:
            audience:
              const: user
        then:
          properties:
            owner_id:
              type: string
              minLength: 1
      - if:
          properties:
            audience:
              const: workspace
        then:
          properties:
            workspace_id:
              type: string
              minLength: 1
    WatchRule:
      type: object
      additionalProperties: false
      properties:
        watch_id:
          type: string
          minLength: 1
          maxLength: 160
        version:
          type: integer
          minimum: 1
        owner_id:
          type: string
          minLength: 1
          maxLength: 160
        target_type:
          type: string
          enum:
          - variant
          - variant_set
          - offer
          - search
          - basket
          - store
          - promotion
        target_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        price_basis:
          type: string
          enum:
          - item
          - cash_due
          - economic_conditional
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        region:
          type: string
          minLength: 1
        state:
          type: string
          enum:
          - DRAFT
          - NEEDS_INPUT
          - ACTIVE
          - DEGRADED
          - VERIFYING
          - TRIGGERED
          - NOTIFIED
          - DELIVERY_FAILED
          - PAUSED
          - EXPIRED
          - CLOSED
        expires_at:
          type: string
          format: date-time
        rearm_after_nonqualifying:
          type: boolean
        channel_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        quiet_hours_timezone:
          type: string
          minLength: 1
        predicate:
          $ref: '#/components/schemas/Predicate'
      required:
      - watch_id
      - version
      - owner_id
      - target_type
      - target_ids
      - price_basis
      - currency
      - region
      - state
      - expires_at
      - rearm_after_nonqualifying
      - channel_ids
      - quiet_hours_timezone
      - predicate
    IdentityDecision:
      type: object
      additionalProperties: false
      properties:
        decision_id:
          type: string
          minLength: 1
          maxLength: 160
        listing_id:
          type: string
          minLength: 1
          maxLength: 160
        candidate_variant_id:
          type:
          - string
          - 'null'
        relation:
          type: string
          enum:
          - same_variant
          - same_model
          - different
          - substitute
          - unresolved
          - rejected
        hard_conflicts:
          type: array
          items:
            type: string
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        rule_version:
          type: string
          minLength: 1
          maxLength: 160
        reviewer_id:
          type:
          - string
          - 'null'
        supersedes_id:
          type:
          - string
          - 'null'
        decided_at:
          type: string
          format: date-time
      required:
      - decision_id
      - listing_id
      - candidate_variant_id
      - relation
      - hard_conflicts
      - evidence_refs
      - rule_version
      - reviewer_id
      - supersedes_id
      - decided_at
    Operation:
      type: object
      additionalProperties: false
      properties:
        operation_id:
          type: string
          minLength: 1
          maxLength: 160
        state:
          type: string
          enum:
          - ACCEPTED
          - RUNNING
          - SUCCEEDED
          - PARTIAL
          - BLOCKED
          - FAILED
          - CANCELED
          - OUTCOME_UNKNOWN
        stage:
          type: string
        resource_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        failure_code:
          type:
          - string
          - 'null'
        retry_safe:
          type: boolean
        version:
          type: integer
          minimum: 1
        updated_at:
          type: string
          format: date-time
      required:
      - operation_id
      - state
      - stage
      - resource_ids
      - evidence_refs
      - failure_code
      - retry_safe
      - version
      - updated_at
    Error:
      type: object
      additionalProperties: false
      properties:
        code:
          type: string
          enum:
          - INVALID_INPUT
          - UNAUTHORIZED
          - FORBIDDEN
          - NOT_FOUND
          - CONFLICT
          - UNSUPPORTED_CAPABILITY
          - SOURCE_POLICY_DENIED
          - QUOTE_EXPIRED
          - BUDGET_EXHAUSTED
          - DEPENDENCY_UNAVAILABLE
        message:
          type: string
        operation_id:
          type:
          - string
          - 'null'
        retry_safe:
          type: boolean
      required:
      - code
      - message
      - operation_id
      - retry_safe
    IntakeRequest:
      type: object
      additionalProperties: false
      properties:
        url:
          type: string
          format: uri
          maxLength: 8192
        kind:
          type: string
          enum:
          - listing
          - store
          - unknown
        save:
          type: boolean
        collection_id:
          type:
          - string
          - 'null'
        region:
          type: string
          minLength: 1
      required:
      - url
      - kind
      - save
      - region
    SearchIntent:
      type: object
      additionalProperties: false
      properties:
        text:
          type: string
          maxLength: 2000
        category:
          type:
          - string
          - 'null'
        identifiers:
          type: array
          items:
            type: string
        required_attributes:
          type: object
          additionalProperties:
            type:
            - string
            - number
            - boolean
        preferred_attributes:
          type: object
          additionalProperties:
            type:
            - string
            - number
            - boolean
        price_basis:
          type: string
          enum:
          - item
          - cash_due
          - economic_conditional
        budget:
          $ref: '#/components/schemas/Money'
        region:
          type: string
        condition:
          type: string
          enum:
          - new
          - used
          - refurbished
          - any
        excluded_sellers:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        delivery_before:
          type: string
          format: date-time
        allow_discovery:
          type: boolean
      required:
      - text
      - required_attributes
      - price_basis
      - region
      - condition
      - allow_discovery
    Product:
      type: object
      additionalProperties: false
      properties:
        product_id:
          type: string
          minLength: 1
          maxLength: 160
        model_id:
          type: string
          minLength: 1
          maxLength: 160
        title:
          type: string
        kind:
          type: string
          enum:
          - model
          - variant
          - bundle
          - unique_item
        attributes:
          type: object
          additionalProperties:
            type:
            - string
            - number
            - boolean
            - 'null'
        variant_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        version:
          type: integer
          minimum: 1
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - product_id
      - model_id
      - title
      - kind
      - attributes
      - variant_ids
      - version
      - evidence_refs
    OfferSummary:
      type: object
      additionalProperties: false
      properties:
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        variant_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        source_id:
          type: string
          minLength: 1
          maxLength: 160
        url:
          type: string
          format: uri
        price:
          $ref: '#/components/schemas/Money'
        availability:
          type: string
          enum:
          - in_stock
          - out_of_stock
          - preorder
          - backorder
          - unknown
        observed_at:
          type: string
          format: date-time
        exact_match:
          type: boolean
        unknown_fields:
          type: array
          items:
            type: string
      required:
      - offer_id
      - variant_id
      - seller_id
      - source_id
      - url
      - availability
      - observed_at
      - exact_match
      - unknown_fields
    SearchResponse:
      type: object
      additionalProperties: false
      properties:
        products:
          type: array
          items:
            $ref: '#/components/schemas/Product'
        offers:
          type: array
          items:
            $ref: '#/components/schemas/OfferSummary'
        coverage_note:
          type: string
        ranking_policy_version:
          type: string
          minLength: 1
          maxLength: 160
        discovery_operation_id:
          type:
          - string
          - 'null'
        cursor:
          type:
          - string
          - 'null'
      required:
      - products
      - offers
      - coverage_note
      - ranking_policy_version
      - discovery_operation_id
      - cursor
    QuoteRequest:
      type: object
      additionalProperties: false
      properties:
        region:
          type: string
        entitlement_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        price_basis:
          type: string
          enum:
          - cash_due
          - economic_conditional
        lines:
          type: array
          minItems: 1
          maxItems: 100
          items:
            type: object
            additionalProperties: false
            properties:
              offer_id:
                type: string
                minLength: 1
                maxLength: 160
              quantity:
                type: integer
                minimum: 1
            required:
            - offer_id
            - quantity
      required:
      - lines
      - region
      - entitlement_ids
      - price_basis
    SavedItem:
      type: object
      additionalProperties: false
      properties:
        saved_item_id:
          type: string
          minLength: 1
          maxLength: 160
        owner_id:
          type: string
          minLength: 1
          maxLength: 160
        original_url:
          type: string
          format: uri
        resolved_product_id:
          type:
          - string
          - 'null'
        note:
          type: string
        version:
          type: integer
          minimum: 1
      required:
      - saved_item_id
      - owner_id
      - original_url
      - resolved_product_id
      - note
      - version
    SaveRequest:
      type: object
      additionalProperties: false
      properties:
        url:
          type: string
          format: uri
        product_id:
          type:
          - string
          - 'null'
        note:
          type: string
          maxLength: 5000
        collection_id:
          type:
          - string
          - 'null'
      required:
      - url
      - note
    ProjectRequest:
      type: object
      additionalProperties: false
      properties:
        name:
          type: string
          minLength: 1
          maxLength: 200
        objective:
          type: string
          maxLength: 5000
        budget:
          $ref: '#/components/schemas/Money'
        deadline:
          type: string
          format: date-time
        visibility:
          type: string
          enum:
          - private
          - shared
        saved_item_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - name
      - objective
      - visibility
      - saved_item_ids
    Project:
      type: object
      additionalProperties: false
      properties:
        project_id:
          type: string
          minLength: 1
          maxLength: 160
        owner_id:
          type: string
          minLength: 1
          maxLength: 160
        name:
          type: string
        objective:
          type: string
        version:
          type: integer
          minimum: 1
        saved_item_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - project_id
      - owner_id
      - name
      - objective
      - version
      - saved_item_ids
    ProjectUpdate:
      type: object
      additionalProperties: false
      properties:
        expected_version:
          type: integer
          minimum: 1
        name:
          type: string
          maxLength: 200
        objective:
          type: string
          maxLength: 5000
        saved_item_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - expected_version
    WatchCreate:
      type: object
      additionalProperties: false
      properties:
        target_type:
          type: string
          enum:
          - variant
          - variant_set
          - offer
          - search
          - basket
          - store
          - promotion
        target_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        price_basis:
          type: string
          enum:
          - item
          - cash_due
          - economic_conditional
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        region:
          type: string
        expires_at:
          type: string
          format: date-time
        channel_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        rearm_after_nonqualifying:
          type: boolean
        predicate:
          $ref: '#/components/schemas/Predicate'
      required:
      - target_type
      - target_ids
      - price_basis
      - currency
      - region
      - expires_at
      - channel_ids
      - rearm_after_nonqualifying
      - predicate
    WatchUpdate:
      type: object
      additionalProperties: false
      properties:
        expected_version:
          type: integer
          minimum: 1
        state:
          type: string
          enum:
          - ACTIVE
          - PAUSED
          - CLOSED
        expires_at:
          type: string
          format: date-time
        predicate:
          $ref: '#/components/schemas/Predicate'
      required:
      - expected_version
    ChangeFeed:
      type: object
      additionalProperties: false
      properties:
        episodes:
          type: array
          items:
            type: object
            properties:
              episode_id:
                type: string
                minLength: 1
                maxLength: 160
              watch_id:
                type: string
                minLength: 1
                maxLength: 160
              quote_id:
                type:
                - string
                - 'null'
              occurred_at:
                type: string
                format: date-time
            required:
            - episode_id
            - watch_id
            - occurred_at
            additionalProperties: false
        cursor:
          type:
          - string
          - 'null'
      required:
      - episodes
      - cursor
    History:
      type: object
      additionalProperties: false
      properties:
        product_id:
          type: string
          minLength: 1
          maxLength: 160
        basis:
          type: string
          enum:
          - item
          - cash_due
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        coverage_note:
          type: string
        points:
          type: array
          items:
            type: object
            properties:
              at:
                type: string
                format: date-time
              amount_minor:
                type:
                - integer
                - 'null'
                minimum: 0
              source_count:
                type: integer
                minimum: 0
            required:
            - at
            - amount_minor
            - source_count
            additionalProperties: false
      required:
      - product_id
      - basis
      - currency
      - coverage_note
      - points
    ForecastRequest:
      type: object
      additionalProperties: false
      properties:
        target_id:
          type: string
          minLength: 1
          maxLength: 160
        target_type:
          type: string
          enum:
          - price
          - threshold
          - restock
          - stockout
        horizon_days:
          type: integer
          minimum: 1
          maximum: 365
        threshold:
          $ref: '#/components/schemas/Money'
      required:
      - target_id
      - target_type
      - horizon_days
    Forecast:
      type: object
      additionalProperties: false
      properties:
        forecast_id:
          type: string
          minLength: 1
          maxLength: 160
        status:
          type: string
          enum:
          - available
          - abstained
          - withdrawn
        target_id:
          type: string
          minLength: 1
          maxLength: 160
        origin:
          type: string
          format: date-time
        horizon_days:
          type: integer
          minimum: 1
        model_version:
          type:
          - string
          - 'null'
        coverage_note:
          type: string
        reason:
          type:
          - string
          - 'null'
        quantiles_minor:
          type: object
          additionalProperties:
            type: integer
            minimum: 0
        currency:
          type: string
          pattern: ^[A-Z]{3}$
      required:
      - forecast_id
      - status
      - target_id
      - origin
      - horizon_days
      - model_version
      - coverage_note
      - reason
      - quantiles_minor
      - currency
    BasketPlanRequest:
      type: object
      additionalProperties: false
      properties:
        project_id:
          type: string
          minLength: 1
          maxLength: 160
        price_basis:
          type: string
          enum:
          - cash_due
          - economic_conditional
        max_sellers:
          type: integer
          minimum: 1
          maximum: 20
        region:
          type: string
        budget:
          $ref: '#/components/schemas/Money'
        allow_substitution:
          type: boolean
      required:
      - project_id
      - price_basis
      - max_sellers
      - region
      - budget
      - allow_substitution
    BasketPlan:
      type: object
      additionalProperties: false
      properties:
        plan_id:
          type: string
          minLength: 1
          maxLength: 160
        status:
          type: string
          enum:
          - feasible
          - infeasible
          - partial
          - budget_exhausted
        quote_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        optimality:
          type: string
          enum:
          - not_claimed
          - best_within_budget
          - proven_over_candidate_set
        candidate_set_hash:
          type: string
          minLength: 1
          maxLength: 160
        unresolved_constraints:
          type: array
          items:
            type: string
      required:
      - plan_id
      - status
      - quote_ids
      - optimality
      - candidate_set_hash
      - unresolved_constraints
    ReferralRequest:
      type: object
      additionalProperties: false
      properties:
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_id:
          type:
          - string
          - 'null'
        surface:
          type: string
          enum:
          - web
          - extension
          - mobile
          - agent
        disclosure_acknowledged:
          type: boolean
      required:
      - offer_id
      - surface
      - disclosure_acknowledged
    Referral:
      type: object
      additionalProperties: false
      properties:
        referral_id:
          type: string
          minLength: 1
          maxLength: 160
        destination_url:
          type: string
          format: uri
        affiliate_applied:
          type: boolean
        disclosure:
          type: string
        created_at:
          type: string
          format: date-time
      required:
      - referral_id
      - destination_url
      - affiliate_applied
      - disclosure
      - created_at
    PurchaseIntentRequest:
      type: object
      additionalProperties: false
      properties:
        quote_id:
          type: string
          minLength: 1
          maxLength: 160
        execution_level:
          type: string
          enum:
          - E1
          - E2
          - E3
          - E4
        max_cash_due:
          $ref: '#/components/schemas/Money'
        address_ref:
          type: string
          minLength: 1
          maxLength: 160
        payment_ref:
          type: string
          minLength: 1
          maxLength: 160
        deadline:
          type: string
          format: date-time
      required:
      - quote_id
      - execution_level
      - max_cash_due
      - address_ref
      - payment_ref
      - deadline
    PurchaseIntent:
      type: object
      additionalProperties: false
      properties:
        intent_id:
          type: string
          minLength: 1
          maxLength: 160
        owner_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_id:
          type: string
          minLength: 1
          maxLength: 160
        state:
          type: string
          enum:
          - DRAFT
          - PREPARING
          - QUOTED
          - AWAITING_APPROVAL
          - APPROVED
          - RESERVED
          - SUBMITTING
          - CONFIRMED
          - REQUOTE_REQUIRED
          - DENIED
          - CANCELED
          - FAILED
          - OUTCOME_UNKNOWN
        version:
          type: integer
          minimum: 1
      required:
      - intent_id
      - owner_id
      - quote_id
      - state
      - version
    ApprovalRequest:
      type: object
      additionalProperties: false
      properties:
        intent_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_hash:
          type: string
          minLength: 1
          maxLength: 160
        max_cash_due:
          $ref: '#/components/schemas/Money'
        expires_at:
          type: string
          format: date-time
        trusted_confirmation_token:
          type: string
          minLength: 1
          maxLength: 160
      required:
      - intent_id
      - quote_hash
      - max_cash_due
      - expires_at
      - trusted_confirmation_token
    Approval:
      type: object
      additionalProperties: false
      properties:
        approval_id:
          type: string
          minLength: 1
          maxLength: 160
        intent_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_hash:
          type: string
          minLength: 1
          maxLength: 160
        max_cash_due:
          $ref: '#/components/schemas/Money'
        expires_at:
          type: string
          format: date-time
        approved_at:
          type: string
          format: date-time
        scope_hash:
          type: string
          minLength: 1
          maxLength: 160
        intent_version:
          type: integer
          minimum: 1
      required:
      - approval_id
      - intent_id
      - quote_hash
      - max_cash_due
      - expires_at
      - approved_at
      - scope_hash
      - intent_version
      description: Server-authoritative digest of the exact approved intent, quote,
        seller/line set, payment/address references, bounds and expiry. Recompute/check
        scope before any execution.
    ExecuteRequest:
      type: object
      additionalProperties: false
      properties:
        approval_id:
          type: string
          minLength: 1
          maxLength: 160
        expected_version:
          type: integer
          minimum: 1
        policy_version:
          type: string
          minLength: 1
          maxLength: 160
      required:
      - approval_id
      - expected_version
      - policy_version
    Order:
      type: object
      additionalProperties: false
      properties:
        order_id:
          type: string
          minLength: 1
          maxLength: 160
        merchant_order_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        intent_id:
          type:
          - string
          - 'null'
        status:
          type: string
          enum:
          - confirmed
          - fulfilling
          - shipped
          - delivered
          - canceled
          - return_requested
          - returned
          - refund_pending
          - refunded
          - unknown
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        charged:
          $ref: '#/components/schemas/Money'
      required:
      - order_id
      - merchant_order_id
      - seller_id
      - intent_id
      - status
      - evidence_refs
      - charged
    Capabilities:
      type: object
      additionalProperties: false
      properties:
        configuration:
          type: string
        capabilities:
          type: array
          items:
            type: object
            properties:
              name:
                type: string
              scope:
                type: string
              evidence_ref:
                type:
                - string
                - 'null'
              maturity:
                type: string
                enum:
                - specified
                - implemented
                - qualified
              availability:
                type: string
                enum:
                - unassessed
                - supported
                - degraded
                - user_assisted
                - blocked
                - prohibited
                - retired
            required:
            - name
            - scope
            - maturity
            - availability
            additionalProperties: false
      required:
      - configuration
      - capabilities
    PrivacyRequest:
      type: object
      additionalProperties: false
      properties:
        kind:
          type: string
          enum:
          - export
          - delete
          - correct
          - revoke
        resource_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        confirmation_token:
          type: string
          minLength: 1
          maxLength: 160
      required:
      - kind
      - resource_ids
      - confirmation_token
    SourceHealth:
      type: object
      additionalProperties: false
      properties:
        source_id:
          type: string
          minLength: 1
          maxLength: 160
        state:
          type: string
          enum:
          - active
          - partial
          - degraded
          - blocked
          - unqualified
        as_of:
          type: string
          format: date-time
        capability_notes:
          type: array
          items:
            type: string
        next_review_at:
          type: string
          format: date-time
      required:
      - source_id
      - state
      - as_of
      - capability_notes
      - next_review_at
    QuoteLine:
      type: object
      additionalProperties: false
      properties:
        line_id:
          type: string
          minLength: 1
          maxLength: 160
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        variant_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        quantity:
          type: integer
          minimum: 1
        unit_price:
          $ref: '#/components/schemas/Money'
        observation_id:
          type: string
          minLength: 1
          maxLength: 160
        context_hash:
          type: string
          minLength: 1
          maxLength: 160
      required:
      - line_id
      - offer_id
      - variant_id
      - seller_id
      - quantity
      - unit_price
      - observation_id
      - context_hash
    Predicate:
      oneOf:
      - type: object
        additionalProperties: false
        properties:
          metric:
            type: string
            enum:
            - price.item
            - price.cash_due
            - price.economic_conditional
            - availability
            - promotion.eligible
            - store.new_product
            - store.new_deal
            - basket.feasible
          op:
            type: string
            enum:
            - lt
            - lte
            - eq
            - changed
          value:
            type:
            - integer
            - string
            - boolean
          currency:
            type: string
            pattern: ^[A-Z]{3}$
        required:
        - metric
        - op
        allOf:
        - if:
            properties:
              op:
                enum:
                - lt
                - lte
                - eq
          then:
            required:
            - value
        - if:
            properties:
              metric:
                enum:
                - price.item
                - price.cash_due
                - price.economic_conditional
          then:
            required:
            - currency
            properties:
              value:
                type: integer
                minimum: 0
      - type: object
        additionalProperties: false
        properties:
          all:
            type: array
            minItems: 1
            maxItems: 20
            items:
              $ref: '#/components/schemas/Predicate'
        required:
        - all
      - type: object
        additionalProperties: false
        properties:
          any:
            type: array
            minItems: 1
            maxItems: 20
            items:
              $ref: '#/components/schemas/Predicate'
        required:
        - any
      - type: object
        additionalProperties: false
        properties:
          not:
            $ref: '#/components/schemas/Predicate'
        required:
        - not
      description: 'Canonical bounded watch grammar. Service limits: maximum depth
        8, maximum 256 total nodes, strict metric/operator type checking. Missing
        evidence evaluates UNKNOWN; NOT UNKNOWN is UNKNOWN and cannot trigger.'
    ServiceProfile:
      type: object
      additionalProperties: false
      properties:
        delivery_label:
          type:
          - string
          - 'null'
          maxLength: 300
        delivery_by:
          type:
          - string
          - 'null'
          format: date-time
        return_window_days:
          type:
          - integer
          - 'null'
          minimum: 0
        return_shipping_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        warranty_or_service_summary:
          type:
          - string
          - 'null'
          maxLength: 800
        seller_confidence:
          type: string
          enum:
          - qualified
          - limited
          - unknown
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - delivery_label
      - delivery_by
      - return_window_days
      - return_shipping_minor
      - warranty_or_service_summary
      - seller_confidence
      - evidence_refs
    RouteAugmentation:
      type: object
      additionalProperties: false
      properties:
        augmentation_id:
          type: string
          minLength: 1
          maxLength: 160
        kind:
          type: string
          enum:
          - rebate
          - cashback
          - return_shipping
          - price_protection
          - service_contract
          - warranty
          - insurance
          - other
        consumer_label:
          type: string
          minLength: 1
          maxLength: 200
        obligor:
          type: string
          minLength: 1
          maxLength: 300
        user_value_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        platform_cost_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        covered_events:
          type: array
          items:
            type: string
            maxLength: 300
        exclusions:
          type: array
          items:
            type: string
            maxLength: 500
        claim_process:
          type:
          - string
          - 'null'
          maxLength: 1200
        terms_url:
          type:
          - string
          - 'null'
          format: uri
        expires_at:
          type:
          - string
          - 'null'
          format: date-time
        qualification_state:
          type: string
          enum:
          - proposed
          - legal_review
          - partner_review
          - qualified
          - suspended
          - retired
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - augmentation_id
      - kind
      - consumer_label
      - obligor
      - user_value_minor
      - platform_cost_minor
      - currency
      - covered_events
      - exclusions
      - claim_process
      - terms_url
      - expires_at
      - qualification_state
      - evidence_refs
    PurchaseRoute:
      type: object
      additionalProperties: false
      properties:
        route_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_id:
          type: string
          minLength: 1
          maxLength: 160
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        variant_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_of_record:
          type: string
          minLength: 1
          maxLength: 300
        cash_due_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        conditional_future_value_minor:
          type: integer
          minimum: 0
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        service_profile:
          $ref: '#/components/schemas/ServiceProfile'
        augmentations:
          type: array
          items:
            $ref: '#/components/schemas/RouteAugmentation'
        coverage_status:
          type: string
          enum:
          - complete
          - estimated
          - incomplete
        recommendation_role:
          type: string
          enum:
          - recommended
          - cheapest_verified
          - amenity_alternative
          - other_alternative
          - show_all_only
        explanation:
          type: array
          items:
            type: string
            maxLength: 500
        unknowns:
          type: array
          items:
            type: string
            maxLength: 300
      required:
      - route_id
      - quote_id
      - offer_id
      - seller_id
      - variant_id
      - seller_of_record
      - cash_due_minor
      - conditional_future_value_minor
      - currency
      - service_profile
      - augmentations
      - coverage_status
      - recommendation_role
      - explanation
      - unknowns
    RouteEvaluationRequest:
      type: object
      additionalProperties: false
      properties:
        shopping_mission_id:
          type:
          - string
          - 'null'
          maxLength: 160
        variant_id:
          type: string
          minLength: 1
          maxLength: 160
        offer_ids:
          type: array
          minItems: 1
          items:
            type: string
            minLength: 1
            maxLength: 160
        objective:
          type: string
          enum:
          - balanced
          - cash_due
          - delivery
          - preferred_seller
        show_all:
          type: boolean
      required:
      - shopping_mission_id
      - variant_id
      - offer_ids
      - objective
      - show_all
    RouteEvaluation:
      type: object
      additionalProperties: false
      properties:
        evaluation_id:
          type: string
          minLength: 1
          maxLength: 160
        coverage_summary:
          type: string
          maxLength: 1000
        recommended_route_id:
          type:
          - string
          - 'null'
          maxLength: 160
        routes:
          type: array
          items:
            $ref: '#/components/schemas/PurchaseRoute'
        candidate_count:
          type: integer
          minimum: 0
        qualifying_count:
          type: integer
          minimum: 0
        shown_count:
          type: integer
          minimum: 0
        unknowns:
          type: array
          items:
            type: string
            maxLength: 300
      required:
      - evaluation_id
      - coverage_summary
      - recommended_route_id
      - routes
      - candidate_count
      - qualifying_count
      - shown_count
      - unknowns
  securitySchemes:
    oauth:
      type: oauth2
      flows:
        authorizationCode:
          authorizationUrl: https://auth.shopping-home.invalid/authorize
          tokenUrl: https://auth.shopping-home.invalid/token
          scopes:
            commerce:read: Read permitted public commerce data
            workspace:read: Read authorized private workspace
            workspace:write: Modify authorized workspace
            purchase:prepare: Prepare a purchase intent
            purchase:execute: Execute an approved purchase
            privacy:manage: Request account data operations
            operations:read: Read privileged source health
````
<!-- FILE-END: contracts/openapi.yaml -->

## Native source: contracts/adapter.interface.ts

<!-- FILE-BEGIN: contracts/adapter.interface.ts SHA256: cf5377f96d3f34843ea939b2bb6d00f28114517e0680f1f0624378347c2995e6 -->
````typescript
/** SH-SPEC-001: proposed adapter boundary; not an installed merchant integration.
 * Adapters describe/extract. The supervisor owns network access, budgets and policy.
 */
export type Audience =
  | { kind: "public" }
  | { kind: "user"; principalId: string }
  | { kind: "workspace"; workspaceId: string };
export type AcquisitionMethod = "feed" | "api" | "http" | "browser" | "user_capture";
export interface SourceContext {
  sourceId: string;
  storefrontId: string;
  sellerId?: string;
  region: string;
  language: string;
  audience: Audience;
  policy: { id: string; version: number; allowedFields: readonly string[] };
  selectedVariant: Readonly<Record<string, string | number | boolean>>;
}
export interface Capability {
  operation: "discover" | "observe" | "promotion_read" | "cart_prepare";
  method: AcquisitionMethod;
  supportedCategories: readonly string[];
  authentication: "none" | "user_session" | "provider_credential";
  limits: { maximumSeconds: number; maximumBytes: number };
}
export interface RequestPlan {
  method: AcquisitionMethod;
  destinationUrl: string;
  credentialCapabilityRef?: string; // Never raw credentials or cookies.
  expectedContentTypes: readonly string[];
  context: SourceContext;
  continuation?: string;
}
export interface FetchReceipt {
  operationId: string;
  sourceEventKey: string;
  observedAt: string;
  receivedAt: string;
  status: "received" | "blocked" | "failed" | "partial";
  sanitizedArtifactRef?: string;
  contentHash?: string;
  finalUrl?: string;
  byteCount: number;
  failureCode?: string;
}
export interface ExtractedField<T = unknown> {
  value: T | null;
  certainty: "observed" | "inferred" | "unknown" | "conflicting";
  evidenceLocator?: string;
  originalValue?: string;
}
export interface Extraction {
  listingKey: string;
  fields: Readonly<Record<string, ExtractedField>>;
  discoveredUrls: readonly string[];
  conflicts: readonly { field: string; reason: string }[];
  context: SourceContext;
}
export interface MerchantAdapter {
  readonly name: string;
  readonly version: string;
  describeCapabilities(context: SourceContext): readonly Capability[];
  planDiscovery(context: SourceContext, continuation?: string): RequestPlan;
  planObservation(context: SourceContext, listingUrl: string): RequestPlan;
  extract(receipt: FetchReceipt, permittedContent: Uint8Array): Extraction;
  classifyFailure(receipt: FetchReceipt): {
    reason: string;
    retrySafe: boolean;
    backoffSeconds?: number;
    requiresHumanOrPolicyReview: boolean;
  };
}
// No eval(), arbitrary browser-agent loop, source-policy mutation, payment method,
// or private workspace database handle belongs in this interface.
````
<!-- FILE-END: contracts/adapter.interface.ts -->

## Native source: db/001_core.reference.sql

<!-- FILE-BEGIN: db/001_core.reference.sql SHA256: 61ed121db78ed58446126e63c04887eb76b455d2ad88289691fd99f463900b30 -->
````sql
-- SH-SPEC-001 Rev 1.0 — PostgreSQL core reference schema.
-- NOT EXECUTED in this package. Requires migration, access-policy, retention and
-- concurrency integration tests against the chosen PostgreSQL release.
-- IDs are application-issued opaque text, not trusted authorization tokens.
-- JSONB stores category/contract-specific data; it is not an authorization bypass.
BEGIN;
CREATE TABLE principal (
  id text PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('user','operator','service')),
  created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE TABLE workspace (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id),
  name text NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE workspace_member (
  workspace_id text REFERENCES workspace(id), principal_id text REFERENCES principal(id),
  role text NOT NULL CHECK (role IN ('owner','editor','viewer')),
  revoked_at timestamptz, PRIMARY KEY (workspace_id,principal_id)
);
CREATE TABLE consent (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id),
  client_id text NOT NULL, purpose text NOT NULL, scopes text[] NOT NULL,
  granted_at timestamptz NOT NULL, expires_at timestamptz, revoked_at timestamptz,
  credential_ref text -- vault reference only; never raw token/password
);
CREATE TABLE merchant (
  id text PRIMARY KEY, display_name text NOT NULL, legal_name text,
  operating_regions text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE storefront (
  id text PRIMARY KEY, merchant_id text NOT NULL REFERENCES merchant(id),
  origin text NOT NULL, market text NOT NULL, is_marketplace boolean NOT NULL DEFAULT false,
  UNIQUE(origin,market)
);
CREATE TABLE seller (
  id text PRIMARY KEY, merchant_id text REFERENCES merchant(id),
  marketplace_storefront_id text REFERENCES storefront(id), external_seller_id text,
  display_name text NOT NULL,
  UNIQUE(marketplace_storefront_id,external_seller_id)
);
CREATE TABLE source_definition (
  id text PRIMARY KEY, storefront_id text REFERENCES storefront(id),
  kind text NOT NULL CHECK (kind IN ('feed','api','page','session','submission')),
  endpoint_reference text NOT NULL, state text NOT NULL,
  owner_principal_id text REFERENCES principal(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE source_policy (
  policy_id text NOT NULL, version bigint NOT NULL CHECK(version>0),
  source_id text NOT NULL REFERENCES source_definition(id),
  status text NOT NULL CHECK (status IN ('active','expired','withdrawn','unresolved')),
  audience text NOT NULL CHECK (audience IN ('public','user','workspace')),
  allowed_methods text[] NOT NULL, allowed_uses text[] NOT NULL,
  field_allowlist text[] NOT NULL, retention_days integer NOT NULL CHECK(retention_days>=0),
  starts_at timestamptz NOT NULL, valid_until timestamptz NOT NULL,
  approval_reference text NOT NULL, rules jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY(policy_id,version), CHECK(valid_until>starts_at)
);
CREATE TABLE adapter_release (
  id text PRIMARY KEY, adapter_name text NOT NULL, version text NOT NULL,
  artifact_hash text NOT NULL, state text NOT NULL CHECK(state IN ('draft','canary','qualified','withdrawn')),
  reviewer_id text REFERENCES principal(id), evidence_refs text[] NOT NULL DEFAULT '{}',
  UNIQUE(adapter_name,version)
);
CREATE TABLE source_capability (
  id text PRIMARY KEY, source_id text NOT NULL REFERENCES source_definition(id),
  operation text NOT NULL, category text NOT NULL, market text NOT NULL,
  maturity text NOT NULL CHECK(maturity IN ('specified','implemented','qualified')),
  availability text NOT NULL CHECK(availability IN ('unassessed','supported','degraded','user_assisted','blocked','prohibited','retired')),
  adapter_release_id text REFERENCES adapter_release(id), last_qualified_at timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', UNIQUE(source_id,operation,category,market)
);
CREATE TABLE brand (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE product_line (
  id text PRIMARY KEY, brand_id text REFERENCES brand(id), name text NOT NULL,
  parent_line_id text REFERENCES product_line(id), CHECK(parent_line_id IS DISTINCT FROM id)
);
CREATE TABLE product_model (
  id text PRIMARY KEY, brand_id text REFERENCES brand(id), line_id text REFERENCES product_line(id),
  name text NOT NULL, category text NOT NULL, generation text, identifiers jsonb NOT NULL DEFAULT '{}',
  attributes jsonb NOT NULL DEFAULT '{}', version bigint NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE TABLE product_variant (
  id text PRIMARY KEY, model_id text NOT NULL REFERENCES product_model(id),
  kind text NOT NULL CHECK(kind IN ('variant','bundle','digital_configuration','service_configuration')),
  identity_attributes jsonb NOT NULL, identifiers jsonb NOT NULL DEFAULT '{}',
  identity_fingerprint text NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK(version>0),
  state text NOT NULL DEFAULT 'active', UNIQUE(model_id,identity_fingerprint)
);
CREATE TABLE product_instance (
  id text PRIMARY KEY, variant_id text REFERENCES product_variant(id),
  description text NOT NULL, condition_grade text, instance_attributes jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE bundle_component (
  bundle_variant_id text REFERENCES product_variant(id), component_variant_id text REFERENCES product_variant(id),
  quantity integer NOT NULL CHECK(quantity>0), PRIMARY KEY(bundle_variant_id,component_variant_id),
  CHECK(bundle_variant_id<>component_variant_id)
  -- Multi-hop cycle checks require transactional service logic.
);
CREATE TABLE product_relation (
  id text PRIMARY KEY, from_variant_id text NOT NULL REFERENCES product_variant(id),
  to_variant_id text NOT NULL REFERENCES product_variant(id),
  relation text NOT NULL CHECK(relation IN ('compatible_with','substitute','successor','accessory','contains')),
  evidence_refs text[] NOT NULL, rule_version text NOT NULL,
  CHECK(from_variant_id<>to_variant_id), UNIQUE(from_variant_id,to_variant_id,relation)
);
CREATE TABLE listing (
  id text PRIMARY KEY, source_id text NOT NULL REFERENCES source_definition(id),
  external_listing_id text, original_url text NOT NULL, normalized_url text NOT NULL,
  variant_url_context jsonb NOT NULL DEFAULT '{}',
  UNIQUE(source_id,normalized_url)
);
CREATE TABLE resolution_decision (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  candidate_variant_id text REFERENCES product_variant(id),
  relation text NOT NULL CHECK(relation IN ('same_variant','same_model','different','substitute','unresolved','rejected')),
  hard_conflicts text[] NOT NULL DEFAULT '{}', evidence_refs text[] NOT NULL,
  rule_version text NOT NULL, reviewer_id text REFERENCES principal(id),
  supersedes_id text REFERENCES resolution_decision(id), decided_at timestamptz NOT NULL,
  CHECK(relation <> 'same_variant' OR cardinality(hard_conflicts)=0)
);
CREATE TABLE identity_assignment (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  variant_id text NOT NULL REFERENCES product_variant(id),
  decision_id text NOT NULL REFERENCES resolution_decision(id),
  version bigint NOT NULL CHECK(version>0), valid_from timestamptz NOT NULL,
  valid_to timestamptz, UNIQUE(listing_id,version),
  CHECK(valid_to IS NULL OR valid_to>valid_from)
);
CREATE UNIQUE INDEX identity_assignment_current ON identity_assignment(listing_id) WHERE valid_to IS NULL;
CREATE TABLE offer (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  seller_id text NOT NULL REFERENCES seller(id), instance_id text REFERENCES product_instance(id),
  assignment_id text REFERENCES identity_assignment(id), condition text NOT NULL,
  region text NOT NULL, quantity_basis integer NOT NULL CHECK(quantity_basis>0),
  currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), context_hash text NOT NULL,
  context jsonb NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK(version>0),
  UNIQUE(listing_id,seller_id,context_hash)
);
CREATE TABLE artifact (
  id text PRIMARY KEY, content_hash text NOT NULL, object_ref text NOT NULL,
  source_id text REFERENCES source_definition(id), owner_id text REFERENCES principal(id),
  workspace_id text REFERENCES workspace(id), audience text NOT NULL,
  policy_id text, policy_version bigint, created_at timestamptz NOT NULL,
  delete_after timestamptz, purged_at timestamptz,
  FOREIGN KEY(policy_id,policy_version) REFERENCES source_policy(policy_id,version),
  CHECK(audience IN ('public','user','workspace')),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE TABLE observation (
  id text PRIMARY KEY, offer_id text NOT NULL REFERENCES offer(id),
  source_id text NOT NULL REFERENCES source_definition(id), source_event_key text NOT NULL,
  policy_id text NOT NULL, policy_version bigint NOT NULL,
  adapter_release_id text NOT NULL REFERENCES adapter_release(id),
  observed_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
  currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), unit_price_minor bigint CHECK(unit_price_minor>=0),
  availability text NOT NULL CHECK(availability IN ('in_stock','out_of_stock','preorder','backorder','unknown')),
  audience text NOT NULL CHECK(audience IN ('public','user','workspace')),
  owner_id text REFERENCES principal(id), workspace_id text REFERENCES workspace(id),
  fields jsonb NOT NULL DEFAULT '{}', conflicts jsonb NOT NULL DEFAULT '[]',
  FOREIGN KEY(policy_id,policy_version) REFERENCES source_policy(policy_id,version),
  UNIQUE(source_id,source_event_key),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE INDEX observation_offer_time ON observation(offer_id,observed_at DESC);
CREATE TABLE observation_artifact (
  observation_id text REFERENCES observation(id), artifact_id text REFERENCES artifact(id),
  PRIMARY KEY(observation_id,artifact_id)
);
CREATE TABLE promotion (
  id text PRIMARY KEY, source_id text REFERENCES source_definition(id), issuer_merchant_id text REFERENCES merchant(id),
  audience text NOT NULL, owner_id text REFERENCES principal(id),
  kind text NOT NULL, state text NOT NULL, starts_at timestamptz, expires_at timestamptz,
  rules jsonb NOT NULL, verification_refs text[] NOT NULL DEFAULT '{}', version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE membership (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), program text NOT NULL,
  state text NOT NULL, valid_until timestamptz, renewal_terms jsonb,
  credential_ref text, evidence_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE entitlement (
  id text PRIMARY KEY, membership_id text REFERENCES membership(id), owner_id text NOT NULL REFERENCES principal(id),
  kind text NOT NULL, eligibility jsonb NOT NULL, valid_until timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE quote (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), workspace_id text REFERENCES workspace(id),
  audience text NOT NULL CHECK(audience IN ('public','user','workspace')),
  quote_hash text NOT NULL UNIQUE, currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  cash_due_minor bigint CHECK(cash_due_minor>=0), conditional_return_minor bigint NOT NULL CHECK(conditional_return_minor>=0),
  completeness text NOT NULL CHECK(completeness IN ('complete','estimated','incomplete')),
  created_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  calculation_version text NOT NULL, context jsonb NOT NULL, invalidated_at timestamptz,
  CHECK(expires_at>created_at), CHECK(completeness<>'complete' OR cash_due_minor IS NOT NULL),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE TABLE quote_line (
  id text PRIMARY KEY, quote_id text NOT NULL REFERENCES quote(id), offer_id text NOT NULL REFERENCES offer(id),
  assignment_id text REFERENCES identity_assignment(id), observation_id text REFERENCES observation(id),
  quantity integer NOT NULL CHECK(quantity>0), line_cash_minor bigint CHECK(line_cash_minor>=0)
);
CREATE TABLE quote_component (
  id text PRIMARY KEY, quote_id text NOT NULL REFERENCES quote(id), line_id text REFERENCES quote_line(id),
  kind text NOT NULL, amount_minor bigint, certainty text NOT NULL,
  evidence_refs text[] NOT NULL, calculation_detail jsonb NOT NULL
);
CREATE TABLE collection (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), name text NOT NULL,
  visibility text NOT NULL DEFAULT 'private', version bigint NOT NULL DEFAULT 1
);
CREATE TABLE saved_item (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id),
  original_url text NOT NULL, product_variant_id text REFERENCES product_variant(id),
  note text NOT NULL DEFAULT '', intent jsonb NOT NULL DEFAULT '{}',
  version bigint NOT NULL DEFAULT 1 CHECK(version>0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE collection_item (
  collection_id text REFERENCES collection(id), saved_item_id text REFERENCES saved_item(id),
  PRIMARY KEY(collection_id,saved_item_id)
);
CREATE TABLE project (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), name text NOT NULL,
  objective text NOT NULL, budget_minor bigint CHECK(budget_minor>=0), currency char(3), deadline timestamptz,
  constraints jsonb NOT NULL DEFAULT '{}', version bigint NOT NULL DEFAULT 1
);
CREATE TABLE project_item (
  project_id text REFERENCES project(id), saved_item_id text REFERENCES saved_item(id),
  role text NOT NULL, quantity integer NOT NULL CHECK(quantity>0),
  decision jsonb NOT NULL DEFAULT '{}', PRIMARY KEY(project_id,saved_item_id)
);
CREATE TABLE preference (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id),
  kind text NOT NULL CHECK(kind IN ('explicit','inferred')), scope text NOT NULL,
  attribute text NOT NULL, value jsonb NOT NULL, evidence_refs text[] NOT NULL DEFAULT '{}',
  expires_at timestamptz, rejected_at timestamptz
);
CREATE TABLE ownership_record (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), variant_id text REFERENCES product_variant(id),
  description text NOT NULL, acquired_at timestamptz, evidence_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE share_grant (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), resource_kind text NOT NULL,
  resource_id text NOT NULL, grantee_id text REFERENCES principal(id), role text NOT NULL,
  public_token_hash text, expires_at timestamptz, revoked_at timestamptz,
  CHECK(grantee_id IS NOT NULL OR public_token_hash IS NOT NULL)
);
CREATE TABLE watch_rule (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), version bigint NOT NULL CHECK(version>0),
  state text NOT NULL, target jsonb NOT NULL, predicate jsonb NOT NULL,
  price_basis text NOT NULL, currency char(3) NOT NULL, expires_at timestamptz NOT NULL,
  next_check_at timestamptz, delivery_policy jsonb NOT NULL, last_episode_id text
);
CREATE INDEX watch_due ON watch_rule(state,next_check_at);
CREATE TABLE notification_episode (
  id text PRIMARY KEY, watch_id text NOT NULL REFERENCES watch_rule(id), watch_version bigint NOT NULL,
  episode_key text NOT NULL, quote_id text REFERENCES quote(id), evidence_refs text[] NOT NULL,
  occurred_at timestamptz NOT NULL, state text NOT NULL, UNIQUE(watch_id,watch_version,episode_key)
);
CREATE TABLE notification_delivery (
  id text PRIMARY KEY, episode_id text NOT NULL REFERENCES notification_episode(id), channel text NOT NULL,
  destination_ref text NOT NULL, provider_key text NOT NULL, state text NOT NULL,
  attempt_count integer NOT NULL DEFAULT 0 CHECK(attempt_count>=0), receipt_ref text,
  UNIQUE(episode_id,channel,destination_ref), UNIQUE(provider_key)
);
CREATE TABLE forecast (
  id text PRIMARY KEY, target_id text NOT NULL, owner_id text REFERENCES principal(id),
  origin timestamptz NOT NULL, cutoff_at timestamptz NOT NULL, horizon_days integer NOT NULL CHECK(horizon_days>0),
  model_version text, dataset_manifest_ref text, status text NOT NULL,
  prediction jsonb NOT NULL, scope jsonb NOT NULL, withdrawn_at timestamptz,
  CHECK(cutoff_at<=origin)
);
CREATE TABLE operation (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id), operation_type text NOT NULL,
  idempotency_key text NOT NULL, request_hash text NOT NULL, state text NOT NULL,
  stage text NOT NULL, version bigint NOT NULL CHECK(version>0), deadline timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', failure_code text, retry_safe boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(principal_id,operation_type,idempotency_key)
);
CREATE TABLE budget (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), scope text NOT NULL,
  currency char(3) NOT NULL, limit_minor bigint NOT NULL CHECK(limit_minor>=0),
  consumed_minor bigint NOT NULL DEFAULT 0 CHECK(consumed_minor>=0),
  reserved_minor bigint NOT NULL DEFAULT 0 CHECK(reserved_minor>=0),
  valid_from timestamptz NOT NULL, valid_until timestamptz NOT NULL,
  version bigint NOT NULL DEFAULT 1,
  CHECK(consumed_minor+reserved_minor<=limit_minor), CHECK(valid_until>valid_from)
);
CREATE TABLE budget_reservation (
  id text PRIMARY KEY, budget_id text NOT NULL REFERENCES budget(id), operation_id text NOT NULL REFERENCES operation(id),
  amount_minor bigint NOT NULL CHECK(amount_minor>=0), state text NOT NULL,
  expires_at timestamptz NOT NULL, UNIQUE(budget_id,operation_id)
  -- Reserve and update budget totals in ONE locked transaction; this table alone is not atomicity.
);
CREATE TABLE job (
  id text PRIMARY KEY, operation_id text REFERENCES operation(id), kind text NOT NULL,
  work_key text NOT NULL, audience_scope text NOT NULL, source_id text REFERENCES source_definition(id),
  state text NOT NULL, attempt integer NOT NULL DEFAULT 0 CHECK(attempt>=0),
  lease_owner text, lease_until timestamptz, deadline timestamptz NOT NULL,
  reservation_id text REFERENCES budget_reservation(id), payload jsonb NOT NULL
);
CREATE UNIQUE INDEX active_job_dedupe ON job(kind,work_key,audience_scope) WHERE state IN ('ready','leased','running');
CREATE INDEX job_claim ON job(state,lease_until);
CREATE TABLE outbox (
  id text PRIMARY KEY, aggregate_kind text NOT NULL, aggregate_id text NOT NULL,
  aggregate_version bigint NOT NULL, event_type text NOT NULL, schema_version integer NOT NULL,
  audience_scope text NOT NULL, occurred_at timestamptz NOT NULL, payload jsonb NOT NULL,
  published_at timestamptz, UNIQUE(aggregate_kind,aggregate_id,aggregate_version,event_type)
);
CREATE TABLE consumer_cursor (
  consumer_name text NOT NULL, event_id text NOT NULL REFERENCES outbox(id), processed_at timestamptz NOT NULL,
  PRIMARY KEY(consumer_name,event_id)
);
CREATE TABLE affiliate_program (
  id text PRIMARY KEY, network text NOT NULL, merchant_id text REFERENCES merchant(id),
  external_program_id text NOT NULL, status text NOT NULL, terms_version text NOT NULL,
  allowed_surfaces text[] NOT NULL, settlement_rules jsonb NOT NULL,
  UNIQUE(network,external_program_id)
);
CREATE TABLE referral (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), offer_id text NOT NULL REFERENCES offer(id),
  quote_id text REFERENCES quote(id), program_id text REFERENCES affiliate_program(id),
  surface text NOT NULL, destination_url text NOT NULL, disclosure_version text NOT NULL,
  occurred_at timestamptz NOT NULL, route_context jsonb NOT NULL
);
CREATE TABLE affiliate_event (
  id text PRIMARY KEY, program_id text NOT NULL REFERENCES affiliate_program(id), external_event_id text NOT NULL,
  payload_hash text NOT NULL, referral_id text REFERENCES referral(id),
  event_kind text NOT NULL CHECK(event_kind IN ('reported','pending','approved','reversed','settled','adjusted')),
  amount_minor bigint NOT NULL, currency char(3) NOT NULL,
  occurred_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
  supersedes_id text REFERENCES affiliate_event(id), evidence_ref text NOT NULL,
  UNIQUE(program_id,external_event_id)
);
CREATE TABLE settlement (
  id text PRIMARY KEY, program_id text NOT NULL REFERENCES affiliate_program(id),
  external_payment_id text NOT NULL, amount_minor bigint NOT NULL, currency char(3) NOT NULL,
  received_at timestamptz, evidence_ref text NOT NULL, UNIQUE(program_id,external_payment_id)
);
CREATE TABLE settlement_allocation (
  settlement_id text REFERENCES settlement(id), affiliate_event_id text REFERENCES affiliate_event(id),
  amount_minor bigint NOT NULL, PRIMARY KEY(settlement_id,affiliate_event_id)
);
CREATE TABLE reward_entry (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), referral_id text REFERENCES referral(id),
  affiliate_event_id text REFERENCES affiliate_event(id), state text NOT NULL,
  amount_minor bigint NOT NULL, currency char(3) NOT NULL, evidence_ref text NOT NULL,
  reverses_id text REFERENCES reward_entry(id)
);
CREATE TABLE purchase_intent (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), quote_id text NOT NULL REFERENCES quote(id),
  execution_level text NOT NULL CHECK(execution_level IN ('E1','E2','E3','E4')),
  state text NOT NULL, version bigint NOT NULL CHECK(version>0),
  max_cash_due_minor bigint NOT NULL CHECK(max_cash_due_minor>=0), currency char(3) NOT NULL,
  address_ref text NOT NULL, payment_ref text NOT NULL, deadline timestamptz NOT NULL,
  mandate_ref text, constraints jsonb NOT NULL
);
CREATE TABLE approval (
  id text PRIMARY KEY, intent_id text NOT NULL REFERENCES purchase_intent(id), principal_id text NOT NULL REFERENCES principal(id),
  quote_hash text NOT NULL, scope_hash text NOT NULL, max_cash_due_minor bigint NOT NULL CHECK(max_cash_due_minor>=0),
  currency char(3) NOT NULL, approved_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  revoked_at timestamptz, confirmation_evidence_ref text NOT NULL, CHECK(expires_at>approved_at)
);
CREATE TABLE order_record (
  id text PRIMARY KEY, intent_id text REFERENCES purchase_intent(id), owner_id text NOT NULL REFERENCES principal(id),
  seller_id text NOT NULL REFERENCES seller(id), merchant_order_id text NOT NULL,
  status text NOT NULL, charged_minor bigint NOT NULL CHECK(charged_minor>=0), currency char(3) NOT NULL,
  evidence_refs text[] NOT NULL, UNIQUE(seller_id,merchant_order_id)
);
CREATE TABLE order_line (
  id text PRIMARY KEY, order_id text NOT NULL REFERENCES order_record(id),
  variant_id text REFERENCES product_variant(id), offer_id text REFERENCES offer(id),
  quantity integer NOT NULL CHECK(quantity>0), charged_minor bigint NOT NULL CHECK(charged_minor>=0),
  promised_terms jsonb NOT NULL
);
CREATE TABLE post_purchase_case (
  id text PRIMARY KEY, order_id text NOT NULL REFERENCES order_record(id), line_id text REFERENCES order_line(id),
  kind text NOT NULL CHECK(kind IN ('tracking','cancellation','return','refund','chargeback')),
  state text NOT NULL, owner_role text NOT NULL, merchant_case_id text,
  evidence_refs text[] NOT NULL DEFAULT '{}', expected_amount_minor bigint, settled_amount_minor bigint
);
CREATE TABLE audit_event (
  id text PRIMARY KEY, principal_id text REFERENCES principal(id), action text NOT NULL,
  resource_kind text NOT NULL, resource_id text NOT NULL, occurred_at timestamptz NOT NULL,
  reason text, policy_version text, redacted_detail jsonb NOT NULL
);
CREATE TABLE incident (
  id text PRIMARY KEY, kind text NOT NULL, severity text NOT NULL,
  accountable_principal_id text REFERENCES principal(id), state text NOT NULL,
  affected_scope jsonb NOT NULL, evidence_refs text[] NOT NULL,
  opened_at timestamptz NOT NULL, closed_at timestamptz
);
CREATE TABLE privacy_request (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id), kind text NOT NULL,
  state text NOT NULL, created_at timestamptz NOT NULL, completed_at timestamptz,
  receipt_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE deletion_tombstone (
  id text PRIMARY KEY, request_id text NOT NULL REFERENCES privacy_request(id),
  resource_kind text NOT NULL, resource_id_hash text NOT NULL,
  created_at timestamptz NOT NULL, purge_scope jsonb NOT NULL,
  UNIQUE(resource_kind,resource_id_hash)
);
-- Deployment gate: define service roles, grants, row-level policies, private query
-- filters, object-store ACLs, controlled retention deletion and migration tests.
-- Enabling RLS without correct policies is not included as a pretend security fix.

-- REV 1.2: decision compression and route augmentation (REFERENCE ONLY)
CREATE TABLE shopping_mission (
  id text PRIMARY KEY, owner_id text NOT NULL, title text NOT NULL,
  default_vendor_id text, status text NOT NULL, intent_json jsonb NOT NULL,
  opened_at timestamptz NOT NULL, closed_at timestamptz
);
CREATE TABLE purchase_route (
  id text PRIMARY KEY, mission_id text REFERENCES shopping_mission(id),
  quote_id text NOT NULL, offer_id text NOT NULL, seller_id text NOT NULL, variant_id text NOT NULL,
  seller_of_record text NOT NULL, recommendation_role text NOT NULL,
  cash_due_minor bigint, conditional_future_value_minor bigint NOT NULL DEFAULT 0, currency char(3) NOT NULL,
  service_profile_json jsonb NOT NULL, coverage_status text NOT NULL, explanation_json jsonb NOT NULL, created_at timestamptz NOT NULL
);
CREATE TABLE route_augmentation (
  id text PRIMARY KEY, route_id text NOT NULL REFERENCES purchase_route(id), kind text NOT NULL,
  consumer_label text NOT NULL, obligor text NOT NULL, user_value_minor bigint, platform_cost_minor bigint, currency char(3) NOT NULL,
  coverage_json jsonb NOT NULL, claim_process text, terms_url text, qualification_state text NOT NULL, evidence_refs jsonb NOT NULL
);
CREATE TABLE shopping_mission_outcome (
  id text PRIMARY KEY, mission_id text NOT NULL REFERENCES shopping_mission(id),
  external_research_after_recommendation boolean, manual_vendor_checks integer, recommendation_accepted boolean,
  chosen_route_id text, override_reason text, confidence_label text, correction_or_regret boolean, recorded_at timestamptz NOT NULL
);

COMMIT;
````
<!-- FILE-END: db/001_core.reference.sql -->

## Native source: data/state_machines.json

<!-- FILE-BEGIN: data/state_machines.json SHA256: 88d5459877d1c0cf1ba384089c7d4acd0be681e73f7769f2b1657dd4da80b3e0 -->
````json
{
  "acquisition": {
    "stages": [
      {
        "from": "RECEIVED",
        "entry": "Durable intake and original reference",
        "to": "VALIDATED",
        "exit_receipt": "URL and selected context validated",
        "failure_destination": "NEEDS_INPUT",
        "verification": "V03"
      },
      {
        "from": "VALIDATED",
        "entry": "Safe destination and declared target",
        "to": "POLICY_APPROVED",
        "exit_receipt": "Source policy, method and use permitted",
        "failure_destination": "POLICY_BLOCKED",
        "verification": "V02"
      },
      {
        "from": "POLICY_APPROVED",
        "entry": "Valid policy version and source capability",
        "to": "PLANNED",
        "exit_receipt": "Budget, context work key and resource plan recorded",
        "failure_destination": "BUDGET_BLOCKED",
        "verification": "V06"
      },
      {
        "from": "PLANNED",
        "entry": "Current lease and resource/spend reservation",
        "to": "ACQUIRED",
        "exit_receipt": "Fetch receipt and permitted artifact or typed source failure",
        "failure_destination": "SOURCE_BLOCKED",
        "verification": "V05"
      },
      {
        "from": "ACQUIRED",
        "entry": "Receipt plus available permitted content",
        "to": "EXTRACTED",
        "exit_receipt": "Versioned fields, context and conflicts",
        "failure_destination": "EXTRACTION_FAILED",
        "verification": "V05"
      },
      {
        "from": "EXTRACTED",
        "entry": "Field evidence and category context",
        "to": "NORMALIZED",
        "exit_receipt": "Typed money, units, identifiers and preserved unknowns",
        "failure_destination": "NEEDS_REVIEW",
        "verification": "V05"
      },
      {
        "from": "NORMALIZED",
        "entry": "Normalized listing/offer and candidate evidence",
        "to": "RESOLVED",
        "exit_receipt": "Same/different/provisional/unresolved decision recorded",
        "failure_destination": "NEEDS_REVIEW",
        "verification": "V08"
      },
      {
        "from": "RESOLVED",
        "entry": "Current assignment and publication rights",
        "to": "PUBLISHED",
        "exit_receipt": "Authorized read projections and dependent event committed",
        "failure_destination": "POLICY_BLOCKED",
        "verification": "V09"
      }
    ],
    "global_rules": [
      "A durable save survives every source-stage failure.",
      "Blocked states need a new valid prerequisite before resuming.",
      "Publication of an unresolved reference is allowed only without a false exact-product claim.",
      "Operation business state is separate from this stage cursor."
    ],
    "status": "specified_not_an_executing_workflow_engine"
  },
  "purchase": {
    "source": "reference.rules.PURCHASE_TRANSITIONS",
    "rules": [
      "OUTCOME_UNKNOWN cannot transition to SUBMITTING.",
      "Reconciliation must precede a known terminal outcome.",
      "Atomic spending and external execution are not implemented by the reference function."
    ]
  }
}
````
<!-- FILE-END: data/state_machines.json -->

## Native source: reference/basket_v1.py

<!-- FILE-BEGIN: reference/basket_v1.py SHA256: 3147fc1fa8844bd52040e32d39b277250683a0018215f4cbd2f77691a1f6f24b -->
````python
"""Offline Basket behavior examples; not a backend, vault, fetcher or email sender.

Pure functions make disputed release semantics testable. Persistence, provider
reconciliation, network validation and encryption must be implemented separately.
"""
from __future__ import annotations
from dataclasses import dataclass, replace
from datetime import datetime, date, timedelta, time, timezone
from decimal import Decimal
from hashlib import sha256
import json
from typing import Mapping, Sequence
from zoneinfo import ZoneInfo

class ContractError(ValueError):
    """Invalid input; callers must not infer a permissive default."""

def aware(value: datetime) -> datetime:
    if not isinstance(value, datetime) or value.tzinfo is None or value.utcoffset() is None:
        raise ContractError('timezone-aware datetime required')
    return value

def minor(value: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 9007199254740991:
        raise ContractError('bounded nonnegative integer minor units required')
    return value

def local_identity(retailer_id: str, product_key: str, variant_key: str) -> str:
    if not all(isinstance(x, str) and x.strip() for x in (retailer_id, product_key, variant_key)):
        raise ContractError('retailer/product/variant namespace required')
    return sha256(json.dumps([retailer_id,product_key,variant_key],separators=(',',':')).encode()).hexdigest()

def authorize_operation(manifest: Mapping, operation: str, *, owned: bool, role: str = "shopper") -> None:
    if operation not in manifest.get('allowed_operations',[]):
        raise ContractError('release_disabled')
    required_roles = manifest.get('operation_roles', {}).get(operation)
    if required_roles and role not in required_roles:
        raise ContractError('forbidden_role')
    if not owned:
        raise ContractError('forbidden')

def freshness(last_success: datetime | None, now: datetime, failures: int) -> str:
    aware(now)
    if isinstance(failures, bool) or not isinstance(failures,int) or failures < 0:
        raise ContractError('invalid failure count')
    if last_success is None:return 'unknown'
    age = now-aware(last_success)
    if age < timedelta(0):return 'unknown'
    if failures >= 2 or age > timedelta(hours=72):return 'stale'
    return 'fresh' if age <= timedelta(hours=24) else 'recent'

def qualify_observation(*, price: int | None, currency: str | None, variant_confirmed: bool,
                        conflict: bool, context_matches: bool, method: str,
                        previous_price: int | None = None, previous_currency: str | None = None,
                        independently_corroborated: bool = False) -> tuple[str,str]:
    if price is None or currency is None:return ('quarantined','low')
    minor(price)
    if not isinstance(currency,str) or len(currency)!=3 or not currency.isascii() or not currency.isalpha() or currency.upper()!=currency:
        return ('rejected','low')
    if not variant_confirmed or not context_matches or conflict:return ('quarantined','low')
    if previous_currency and previous_currency != currency:return ('quarantined','low')
    if previous_price is not None:
        minor(previous_price)
        if previous_price == 0 and price != 0:return ('quarantined','low')
        if previous_price and Decimal(abs(price-previous_price))/Decimal(previous_price) > Decimal('0.70'):
            return ('quarantined','low')
    if method not in ('feed','structured_page','adapter','browser','manual'):return ('rejected','low')
    if method in ('feed','structured_page') or independently_corroborated:return ('accepted','high')
    if method in ('adapter','browser','manual'):return ('accepted','medium')
    return ('quarantined','low')

@dataclass(frozen=True)
class WatchState:
    watch_id: str
    rule_version: int
    floor_minor: int | None
    currency: str
    last_seen_at: datetime | None = None
    last_stock: str = 'unknown'
    last_price_minor: int | None = None
    active: bool = True
    tracking_confirmed: bool = True
    seen_episode_keys: frozenset[str] = frozenset()

@dataclass(frozen=True)
class WatchEvent:
    key: str
    reasons: tuple[str,...]
    price_minor: int
    baseline_minor: int | None
    observed_at: datetime

def evaluate(state: WatchState, *, price: int, currency: str, stock: str,
             observed_at: datetime, now: datetime, observation_id: str,
             accepted: bool = True, confidence: str = 'high', failures: int = 0,
             any_drop: bool = True, target_minor: int | None = None,
             restock: bool = True) -> tuple[WatchState, WatchEvent | None]:
    minor(price);aware(observed_at);aware(now)
    if stock not in ('in_stock','out_of_stock','preorder','backorder','unknown'):raise ContractError('invalid stock')
    if target_minor is not None:minor(target_minor)
    if state.floor_minor is not None:minor(state.floor_minor)
    if (not state.active or not state.tracking_confirmed or not accepted or confidence not in ('high','medium')
        or state.currency!=currency or freshness(observed_at,now,failures)!='fresh'):
        return state,None
    if state.last_seen_at is not None and observed_at <= aware(state.last_seen_at):return state,None
    baseline = state.floor_minor
    reasons=[]
    # Price can be watched while OOS; stock is always shown, never inferred in-stock.
    if baseline is not None and any_drop and price < baseline:reasons.append('any_drop')
    if target_minor is not None and state.last_price_minor is not None and state.last_price_minor>target_minor and price<=target_minor:
        reasons.append('target')
    if restock and state.last_stock=='out_of_stock' and stock=='in_stock':reasons.append('restock')
    updated=replace(state,last_seen_at=observed_at,last_stock=stock,last_price_minor=price,
                    floor_minor=price if baseline is None else baseline)
    if not reasons:return updated,None
    raw=[state.watch_id,state.rule_version,observation_id,sorted(reasons)]
    key=sha256(json.dumps(raw,separators=(',',':')).encode()).hexdigest()
    if key in state.seen_episode_keys:return updated,None
    updated=replace(updated,seen_episode_keys=state.seen_episode_keys|{key},
                    floor_minor=min(price,baseline) if baseline is not None else price)
    return updated,WatchEvent(key,tuple(reasons),price,baseline,observed_at)

def reminder_schedule(*, item_id: str, revision: int, expiry_date: str | None,
                      expiry_instant: datetime | None, timezone_name: str,
                      now: datetime, windows: Sequence[int]=(14,7,3,1),
                      local_hour: int=9, active: bool=True, muted: bool=False) -> list[dict]:
    aware(now)
    if revision<1 or not item_id:raise ContractError('identity/revision required')
    if expiry_date and expiry_instant:raise ContractError('one expiry representation required')
    if not 0<=local_hour<=23:raise ContractError('invalid local hour')
    if any(isinstance(x,bool) or not isinstance(x,int) or not 0<=x<=365 for x in windows):raise ContractError('invalid window')
    if len(set(windows))!=len(windows):raise ContractError('duplicate windows')
    zone=ZoneInfo(timezone_name)
    if not active or muted or (not expiry_date and expiry_instant is None):return []
    if expiry_date:
        end_day=date.fromisoformat(expiry_date)
        expiry=datetime.combine(end_day+timedelta(days=1),time.min,zone)
    else:
        expiry=aware(expiry_instant).astimezone(zone)
        end_day=expiry.date()
    if now>=expiry:return []
    rows=[];past=[]
    for window in sorted(windows,reverse=True):
        at=datetime.combine(end_day-timedelta(days=window),time(local_hour),zone)
        if at>=expiry:continue
        rec={'item_id':item_id,'revision':revision,'window_days':window,'at':at.isoformat(),
             'key':f'{item_id}:{revision}:{window}:email','catch_up':False}
        if at < now:past.append(rec)
        else:rows.append(rec)
    if past:
        latest=max(past,key=lambda r:datetime.fromisoformat(r['at']))
        latest={**latest,'at':now.isoformat(),'catch_up':True}
        rows.insert(0,latest)
    return rows

def reminder_dispatch_allowed(job_revision: int,current_revision: int,status: str,muted: bool,
                              expires_at: datetime | None,now: datetime) -> bool:
    aware(now)
    return (job_revision==current_revision and status=='active' and not muted and
            expires_at is not None and now<aware(expires_at))

def value_breakdown(item_minor: int, immediate_discount_minor: int, shipping_minor: int | None,
                    tax_minor: int | None, *, purchased_tender_minor: int=0,
                    promotional_tender_minor: int=0, future_benefits: Sequence[Mapping]=(),
                    consumed_origin_ids: Sequence[str]=()) -> dict:
    for x in (item_minor,immediate_discount_minor,purchased_tender_minor,promotional_tender_minor):minor(x)
    if immediate_discount_minor>item_minor:raise ContractError('discount exceeds item')
    if shipping_minor is not None:minor(shipping_minor)
    if tax_minor is not None:minor(tax_minor)
    seen=set(consumed_origin_ids)
    if len(seen)!=len(consumed_origin_ids):raise ContractError('duplicate consumed value origin')
    future=0
    for b in future_benefits:
        origin=b.get('origin_id')
        if not origin or origin in seen:raise ContractError('duplicate value origin or earning/redemption double count')
        seen.add(origin);future+=minor(b['amount_minor'])
    subtotal=item_minor-immediate_discount_minor
    complete=shipping_minor is not None and tax_minor is not None
    total=subtotal+shipping_minor+tax_minor if complete else None
    if total is not None and purchased_tender_minor+promotional_tender_minor>total:raise ContractError('tender exceeds charge')
    return {'item_after_discount_minor':subtotal,'checkout_total_minor':total,
            'new_external_payment_minor':None if total is None else total-purchased_tender_minor-promotional_tender_minor,
            'owned_purchased_value_consumed_minor':purchased_tender_minor,
            'owned_promotional_value_consumed_minor':promotional_tender_minor,
            'future_conditional_face_value_minor':future,
            'face_value_scenario_minor':None if total is None else total-future,
            'complete':complete,'economic_cost_is_user_valued':True}

def compatible_routes(route_ids: Sequence[str], allowed_combinations: Sequence[frozenset[str]]=()) -> bool:
    # A supplied combination is a reference permission decision, not merchant truth.
    chosen=frozenset(route_ids)
    if len(chosen)!=len(route_ids):raise ContractError('duplicate route')
    return len(chosen)<=1 or chosen in allowed_combinations

def beta_decision(activation: Decimal, retention: Decimal, alert_value: Decimal, reliability: Decimal,
                  *, critical_defect: bool=False) -> str:
    rates=[activation,retention,alert_value,reliability]
    if any(not isinstance(x,Decimal) or not x.is_finite() or not 0<=x<=1 for x in rates):raise ContractError('finite decimal rates required')
    if critical_defect:return 'blocked_critical_defect'
    if reliability < Decimal('.70') or alert_value < Decimal('.10'):return 'pause_or_narrow'
    if reliability < Decimal('.90'):return 'hold_iterate_reliability'
    passed=sum([activation>=Decimal('.40'),retention>=Decimal('.25'),alert_value>=Decimal('.20'),reliability>=Decimal('.90')])
    return 'proceed_source_gate' if passed>=3 else 'iterate_behavior'


def next_reminder_revision(current_revision: int, before: Mapping, after: Mapping) -> int:
    """Reference revision rule; code/title edits do not recreate delivered reminders."""
    if isinstance(current_revision, bool) or not isinstance(current_revision, int) or current_revision < 1:
        raise ContractError('invalid schedule revision')
    scheduling_fields = ('expiry', 'reminder_days', 'reminder_local_hour', 'reminder_channel')
    changed = any(before.get(k) != after.get(k) for k in scheduling_fields)
    return current_revision + int(changed)
````
<!-- FILE-END: reference/basket_v1.py -->

## Native source: reference/rules.py

<!-- FILE-BEGIN: reference/rules.py SHA256: 57d54a3da84f5436546961969f6c93bd3e855641b8075eced4528e219f485727 -->
````python
"""Selected executable invariants, not production domain services.

This module intentionally has no network, credentials, database, model or payment
interface. Tests demonstrate rule semantics; they do not qualify merchant data,
authorization implementations, distributed transactions or production behavior.
"""
from __future__ import annotations
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from typing import Any, Mapping
import json
import re

class RuleError(ValueError):
    """Invalid or insufficient input for a reference rule."""

def minor(value: Any, *, name: str = 'amount', allow_none: bool = False) -> int | None:
    if value is None and allow_none:
        return None
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise RuleError(f'{name} must be a nonnegative integer minor-unit amount')
    return value

def currency(value: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r'[A-Z]{3}', value):
        raise RuleError('currency must be a three-letter uppercase code')
    return value

def utc(value: str | datetime) -> datetime:
    try:
        t = datetime.fromisoformat(value.replace('Z','+00:00')) if isinstance(value,str) else value
        if not isinstance(t, datetime) or t.tzinfo is None or t.utcoffset() is None:
            raise RuleError('timestamp requires a timezone')
        return t.astimezone(timezone.utc)
    except (ValueError, TypeError, AttributeError) as exc:
        raise RuleError('invalid timezone-aware timestamp') from exc

def request_hash(value: Mapping[str, Any]) -> str:
    try:
        payload = json.dumps(value, sort_keys=True, separators=(',',':'), allow_nan=False)
    except (TypeError, ValueError) as exc:
        raise RuleError('request is not finite JSON') from exc
    return sha256(payload.encode()).hexdigest()

def check_idempotency(stored_hash: str | None, request: Mapping[str, Any]) -> str:
    h=request_hash(request)
    if stored_hash is not None and stored_hash != h:
        raise RuleError('idempotency key reused with different payload')
    return h

def policy_allows(policy: Mapping[str, Any], *, method: str, use: str,
                  audience: str, fields: set[str], now: datetime) -> bool:
    try:
        return bool(policy.get('status') == 'active'
                    and utc(policy['starts_at']) <= utc(now) < utc(policy['valid_until'])
                    and method in policy.get('allowed_methods', [])
                    and use in policy.get('allowed_uses', [])
                    and audience == policy.get('audience')
                    and fields <= set(policy.get('field_allowlist', [])))
    except (KeyError, TypeError, RuleError):
        return False  # Invalid policy never grants permission.

HARD_ATTRIBUTES = ('brand','model','region','capacity','size','color','pack_count','bundle_contents','condition','instance_id')
def identity_relation(a: Mapping[str, Any], b: Mapping[str, Any]) -> tuple[str, list[str]]:
    """Conservative tiny resolver. Missing/conflicting evidence does not auto-merge.

    Inputs must already use normalized units/names. This is not a trained resolver.
    Equal identifiers require corroborating model/brand and nonconflicting attributes.
    """
    conflicts=[k for k in HARD_ATTRIBUTES if a.get(k) is not None and b.get(k) is not None and a[k]!=b[k]]
    if conflicts:
        if set(conflicts) <= {'color','size','capacity'} and a.get('brand') and a.get('model') and a.get('brand')==b.get('brand') and a.get('model')==b.get('model'):
            return 'same_model', conflicts
        return 'different', conflicts
    required=('brand','model','region','pack_count','condition')
    if any(a.get(k) is None or b.get(k) is None for k in required):
        return 'unresolved', []
    # An attribute only present on one side may hide a variant contradiction.
    if any((a.get(k) is None) != (b.get(k) is None) for k in HARD_ATTRIBUTES):
        return 'unresolved', []
    ids_a=a.get('identifiers',{}); ids_b=b.get('identifiers',{})
    shared=set(ids_a) & set(ids_b)
    if any(ids_a[k]!=ids_b[k] for k in shared):
        return 'unresolved', ['identifier_conflict']
    if any(ids_a[k] and ids_a[k]==ids_b[k] for k in shared):
        return 'same_variant', []
    return 'unresolved', []

@dataclass(frozen=True)
class QuoteResult:
    currency: str
    subtotal_minor: int
    discount_minor: int
    cash_due_minor: int | None
    conditional_return_minor: int
    unknown_fields: tuple[str,...]
    completeness: str

def calculate_quote(*, unit_minor: int, quantity: int, currency_code: str,
                    discount_bps: int=0, shipping_minor: int | None=0,
                    tax_minor: int | None=0, fee_minor: int | None=0,
                    conditional_return_minor: int=0) -> QuoteResult:
    unit=minor(unit_minor); cur=currency(currency_code)
    if isinstance(quantity,bool) or not isinstance(quantity,int) or quantity<1:
        raise RuleError('quantity must be a positive integer')
    if isinstance(discount_bps,bool) or not isinstance(discount_bps,int) or not 0<=discount_bps<=10000:
        raise RuleError('discount_bps outside [0,10000]')
    cashback=minor(conditional_return_minor,name='conditional return')
    subtotal=unit*quantity
    discount=int((Decimal(subtotal)*Decimal(discount_bps)/Decimal(10000)).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
    costs={'shipping':minor(shipping_minor,allow_none=True),'tax':minor(tax_minor,allow_none=True),'fee':minor(fee_minor,allow_none=True)}
    unknown=tuple(k for k,v in costs.items() if v is None)
    cash=None if unknown else subtotal-discount+sum(costs.values())
    return QuoteResult(cur,subtotal,discount,cash,cashback,unknown,'incomplete' if unknown else 'complete')

def promo_eligible(rule: Mapping[str, Any], *, subtotal_minor: int, now: datetime,
                   owner_id: str | None, memberships: set[str], applied_codes: set[str]) -> bool:
    subtotal=minor(subtotal_minor)
    if rule.get('verified') is not True or utc(now)>=utc(rule['expires_at']):return False
    if rule.get('owner_id') is not None and owner_id != rule['owner_id']:return False
    if subtotal < minor(rule.get('minimum_minor',0)):return False
    if not set(rule.get('required_memberships',[])) <= memberships:return False
    if set(rule.get('exclusive_with',[])) & applied_codes:return False
    if applied_codes and rule.get('stackability') != 'allowed':return False
    return True

def watch_qualifies(rule: Mapping[str, Any], quote: QuoteResult, *, variant_id: str,
                    in_stock: bool | None, now: datetime) -> bool:
    # A normalized simple price-watch case; the recursive API grammar is not executed here.
    if rule.get('state') not in ('ACTIVE','VERIFYING'):return False
    if utc(now)>=utc(rule['expires_at']):return False
    if variant_id not in rule.get('target_ids',[]):return False
    if currency(rule['currency']) != quote.currency:return False
    if in_stock is not True:return False
    if rule.get('condition')=='back_in_stock':return True
    basis=rule.get('price_basis')
    if basis=='cash_due':value=quote.cash_due_minor
    elif basis=='item':value=quote.subtotal_minor-quote.discount_minor
    else:raise RuleError('conditional economic value requires a separate authorized valuation model')
    if value is None:return False
    threshold=minor(rule['threshold_minor'])
    if rule.get('condition')=='below':return value<threshold
    if rule.get('condition')=='at_or_below':return value<=threshold
    raise RuleError('unsupported predicate')

def episode_key(watch_id: str, version: int, subject: str, episode_id: str) -> str:
    return request_hash({'watch_id':watch_id,'version':version,'subject':subject,'episode_id':episode_id})

def rank_complete_offers(offers: list[dict[str,Any]]) -> tuple[list[dict[str,Any]],list[dict[str,Any]]]:
    """One-currency exact cash-due ranking; commission intentionally ignored."""
    complete=[]; incomplete=[]; currencies={currency(o['currency']) for o in offers}
    if len(currencies)>1:raise RuleError('mixed-currency ranking requires explicit FX basis')
    for o in offers:
        amount=minor(o.get('cash_due_minor'),allow_none=True)
        (complete if o.get('exact_match') is True and o.get('completeness')=='complete' and amount is not None else incomplete).append(o)
    return sorted(complete,key=lambda o:(o['cash_due_minor'],o['offer_id'])), incomplete

PURCHASE_TRANSITIONS={
 'DRAFT':{'PREPARING','CANCELED'},'PREPARING':{'QUOTED','FAILED','CANCELED'},
 'QUOTED':{'AWAITING_APPROVAL','REQUOTE_REQUIRED','CANCELED'},
 'AWAITING_APPROVAL':{'APPROVED','DENIED','REQUOTE_REQUIRED','CANCELED'},
 'APPROVED':{'RESERVED','REQUOTE_REQUIRED','CANCELED'},
 'RESERVED':{'SUBMITTING','REQUOTE_REQUIRED','CANCELED'},
 'SUBMITTING':{'CONFIRMED','OUTCOME_UNKNOWN','FAILED'},
 'OUTCOME_UNKNOWN':{'CONFIRMED','FAILED'}, # Only after independent reconciliation.
 'REQUOTE_REQUIRED':{'PREPARING','CANCELED'},'CONFIRMED':set(),
 'FAILED':set(),'DENIED':set(),'CANCELED':set()
}
def purchase_transition(current: str, target: str, *, reconciled: bool=False) -> str:
    if target not in PURCHASE_TRANSITIONS.get(current,set()):raise RuleError('invalid purchase transition')
    if current=='OUTCOME_UNKNOWN' and not reconciled:raise RuleError('reconciliation required')
    return target

def authorize_purchase(*, quote: Mapping[str,Any], approval: Mapping[str,Any], now: datetime,
                       expected_quote_hash: str, intent_id: str, available_budget_minor: int) -> int:
    """Pure preflight example, NOT atomic reservation, authentication or execution."""
    if quote.get('completeness')!='complete' or quote.get('invalidated'):raise RuleError('quote not executable')
    if utc(now)>=utc(quote['expires_at']) or utc(now)>=utc(approval['expires_at']):raise RuleError('expired quote or approval')
    if approval.get('revoked'):raise RuleError('approval revoked')
    if approval.get('intent_id')!=intent_id:raise RuleError('wrong intent')
    if quote.get('quote_hash') != expected_quote_hash or approval.get('quote_hash') != expected_quote_hash:raise RuleError('quote hash mismatch')
    if currency(quote['currency']) != currency(approval['currency']):raise RuleError('currency mismatch')
    amount=minor(quote['cash_due_minor']); cap=minor(approval['max_cash_due_minor'])
    if amount>cap or amount>minor(available_budget_minor):raise RuleError('amount exceeds authorization or budget')
    return amount

def workload(*, active_contexts: int, checks_daily: int, cold_contexts: int,
             cold_interval_days: int, days: int, browser_share: Decimal,
             browser_seconds: int, artifact_bytes: int) -> dict[str,Decimal]:
    vals=[active_contexts,checks_daily,cold_contexts,days,browser_seconds,artifact_bytes]
    for v in vals:minor(v)
    if not isinstance(cold_interval_days,int) or isinstance(cold_interval_days,bool) or cold_interval_days<=0:raise RuleError('invalid cold interval')
    if not browser_share.is_finite() or not Decimal(0)<=browser_share<=Decimal(1):raise RuleError('invalid browser share')
    total=Decimal(active_contexts*checks_daily*days)+Decimal(cold_contexts*days)/Decimal(cold_interval_days)
    return {'checks':total,'browser_hours':total*browser_share*Decimal(browser_seconds)/Decimal(3600),'artifact_GB':total*Decimal(artifact_bytes)/Decimal(10**9)}
````
<!-- FILE-END: reference/rules.py -->

## Native source: requirements-dev.txt

<!-- FILE-BEGIN: requirements-dev.txt SHA256: 848ee74d46f02cb3ae7e16e1ec8abceef2f79604a2865f80fff6c31fb2847a34 -->
````text
pytest>=8,<10
jsonschema>=4,<5
PyYAML>=6,<7
````
<!-- FILE-END: requirements-dev.txt -->
