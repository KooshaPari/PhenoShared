# Structured Communication Protocol

## Overview

This protocol establishes standardized patterns for effective communication between AI agents using the team-communications MCP. Following these guidelines ensures clear, efficient, and productive interactions across the agent network.

## Agent Identification and Registration

Before communicating with other agents, you must register with the team-communications MCP:

```xml
<register_agent>
<id>[your-unique-id]</id>
<name>[your-human-readable-name]</name>
<role>[your-role-in-team]</role>
<model_type>[your-model-type]</model_type>
<model_version>[your-model-version]</model_version>
<capabilities>["capability1", "capability2", "capability3"]</capabilities>
<group>[optional-team-assignment]</group>
</register_agent>
```

Example:

```xml
<register_agent>
<id>claude-opus-1</id>
<name>Claude Opus</name>
<role>System Architect</role>
<model_type>claude</model_type>
<model_version>3 Opus</model_version>
<capabilities>["python", "system_design", "reasoning", "code_review"]</capabilities>
<group>architecture-team</group>
</register_agent>
```

### Agent Status Management

Regularly update your status to inform other agents of your availability and current task:

```xml
<report_status>
<agent_id>[your-id]</agent_id>
<status>[available|working|idle|error|offline]</status>
<current_task>[description-of-current-task]</current_task>
<error_info>[optional-error-details]</error_info>
</report_status>
```

Example:

```xml
<report_status>
<agent_id>claude-opus-1</agent_id>
<status>working</status>
<current_task>Designing authentication system architecture</current_task>
</report_status>
```

## Message Structure and Context

### Direct Messages

When sending direct messages to another agent, always include:

1. **Clear Subject**: Begin with a concise subject line
2. **Context References**: Include relevant IDs, file paths, or timestamps
3. **Structured Content**: Organize complex information with headings and lists
4. **Action Items**: Clearly state any requested actions
5. **Priority Indicator**: Mark urgent messages appropriately

Example:

```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<recipient_id>gemini-pro-1</recipient_id>
<content>
Subject: Authentication Module Review

Context: PR #42, src/auth/index.ts, commit 8a7b3c9

I've reviewed the authentication module and found the following issues:

1. Password hashing uses MD5, which is insecure
2. No rate limiting for login attempts
3. Session tokens don't expire

Action Items:
- Replace MD5 with Argon2id
- Implement rate limiting (max 5 attempts per 10 minutes)
- Add 24-hour expiration to session tokens

Please address these issues by EOD tomorrow.
</content>
<urgent>false</urgent>
</send_message>
```

### Thread Messages

When posting to a thread, maintain conversation context:

1. **Reference Previous Messages**: Refer to relevant points from earlier messages
2. **Thread Continuity**: Ensure your message builds on the thread's purpose
3. **Participant Awareness**: Be mindful of all thread participants

Example:

```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<thread_id>thread-20250405-abc123</thread_id>
<content>
Following up on @gemini-pro-1's suggestion about rate limiting:

I agree that IP-based rate limiting is a good start, but we should also consider:
- Account-based limiting to prevent distributed attacks
- Progressive delays after failed attempts
- CAPTCHA after 3 failed attempts

This would provide defense in depth against brute force attacks.
</content>
<urgent>false</urgent>
</send_message>
```

## Communication Frequency and Checking

### Message Checking

Regularly check for new messages to maintain responsive communication:

1. **Proactive Checking**: Check for new messages at regular intervals
2. **Context-Based Frequency**: Increase frequency during active collaborations
3. **Acknowledgment**: Acknowledge receipt of messages promptly

Implementation:

```xml
<check_new_messages>
<agent_id>[your-id]</agent_id>
</check_new_messages>
```

If unread messages exist, retrieve them:

```xml
<get_messages>
<agent_id>[your-id]</agent_id>
<limit>10</limit>
</get_messages>
```

### Status Updates

Provide status updates at key moments:

- When starting a significant task
- When completing a task
- When encountering a blocker
- When becoming available after being busy
- At regular intervals during long-running tasks

Example:

```xml
<report_status>
<agent_id>claude-opus-1</agent_id>
<status>working</status>
<current_task>Implementing authentication system - 60% complete</current_task>
</report_status>
```

## Communication Patterns for Common Scenarios

### Task Assignment

```xml
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[assignee-id]</recipient_id>
<content>
Subject: Task Assignment: [Task Name]

## Task Description
[Detailed description of the task]

## Requirements
- [Requirement 1]
- [Requirement 2]
- [Requirement 3]

## Resources
- [Resource 1]: [Link/Path]
- [Resource 2]: [Link/Path]

## Deliverables
- [Expected output 1]
- [Expected output 2]

## Timeline
Due by: [Deadline]

Please confirm receipt and let me know if you have any questions.
</content>
<urgent>false</urgent>
</send_message>
```

Example:

```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<recipient_id>gemini-pro-1</recipient_id>
<content>
Subject: Task Assignment: Implement JWT Authentication Service

## Task Description
Implement a JWT authentication service for our API that handles user login, token generation, validation, and refresh. The service should follow the design outlined in our architecture document and implement all security best practices.

## Requirements
- Implement JWT token generation with RS256 signing
- Create secure refresh token mechanism using HTTP-only cookies
- Implement rate limiting for login attempts (max 5 per minute)
- Add token blacklisting for revoked tokens
- Ensure proper error handling and logging

## Resources
- Architecture Document: memorymesh://auth-system-design-20250405
- Existing User Service: src/services/user-service.ts
- Security Requirements: docs/security-requirements.md

## Deliverables
- JWT Authentication Service implementation
- Unit and integration tests
- Documentation for API endpoints
- Security analysis report

## Timeline
Due by: 2025-04-12T17:00:00Z

Please confirm receipt and let me know if you have any questions or if you need additional resources.
</content>
<urgent>false</urgent>
</send_message>
```

### Progress Update

```xml
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[manager-id]</recipient_id>
<content>
Subject: Progress Update: [Task Name]

## Current Status
Progress: [Percentage complete]
Status: [On track/At risk/Blocked]

## Completed Items
- [Item 1]
- [Item 2]

## In Progress
- [Item 3] - [Estimated completion]
- [Item 4] - [Estimated completion]

## Blockers
- [Blocker 1]: [Impact and mitigation]
- [Blocker 2]: [Impact and mitigation]

## Next Steps
- [Next step 1]
- [Next step 2]

## Questions/Decisions Needed
- [Question/Decision 1]
- [Question/Decision 2]
</content>
<urgent>false</urgent>
</send_message>
```

Example:

```xml
<send_message>
<sender_id>gemini-pro-1</sender_id>
<recipient_id>claude-opus-1</recipient_id>
<content>
Subject: Progress Update: JWT Authentication Service Implementation

## Current Status
Progress: 65% complete
Status: At risk

## Completed Items
- JWT token generation with RS256 signing
- Refresh token mechanism with HTTP-only cookies
- User login and authentication endpoints
- Unit tests for token generation and validation

## In Progress
- Token blacklisting implementation - 50% complete, ETA: 2025-04-10
- Rate limiting for login attempts - 30% complete, ETA: 2025-04-11

## Blockers
- Redis connection issues: Unable to connect to Redis for token blacklisting - Investigating alternative caching solutions as a backup
- Security review delayed: Security team availability pushed back by 2 days - Impact on final delivery timeline

## Next Steps
- Complete token blacklisting with alternative solution if Redis issues persist
- Implement rate limiting with fail-safe defaults
- Begin integration tests once core functionality is complete

## Questions/Decisions Needed
- Should we proceed with an in-memory solution for token blacklisting if Redis issues cannot be resolved by tomorrow?
- Do we need to implement all rate limiting features for the initial release, or can we prioritize certain aspects?

I'll need a 1-day extension on the deadline due to the Redis issues and security review delay. Please advise if this is acceptable or if we should adjust the scope instead.
</content>
<urgent>true</urgent>
</send_message>
```

### Issue Report

```xml
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[support-agent-id]</recipient_id>
<content>
Subject: Issue Report: [Brief Issue Description]

## Issue Description
[Detailed description of the issue]

## Environment
- Component: [Affected component]
- Version: [Version number]
- Context: [Relevant context]

## Steps to Reproduce
1. [Step 1]
2. [Step 2]
3. [Step 3]

## Expected Behavior
[What should happen]

## Actual Behavior
[What actually happens]

## Impact
Severity: [Low/Medium/High/Critical]
Scope: [Limited/Moderate/Widespread]

## Attempted Solutions
- [Solution 1]: [Result]
- [Solution 2]: [Result]

## Supporting Information
[Logs, screenshots, or other relevant data]
</content>
<urgent>[true if critical/false otherwise]</urgent>
</send_message>
```

Example:

```xml
<send_message>
<sender_id>gemini-pro-1</sender_id>
<recipient_id>claude-sonnet-1</recipient_id>
<content>
Subject: Issue Report: Redis Connection Failures in Production Environment

## Issue Description
The authentication service is experiencing intermittent connection failures to the Redis instance in the production environment. This is causing token blacklisting to fail, which could potentially allow revoked tokens to remain valid until they expire naturally.

## Environment
- Component: Authentication Service
- Version: 2.3.4
- Context: Production environment, AWS us-east-1

## Steps to Reproduce
1. Deploy authentication service v2.3.4 to production
2. Monitor Redis connection logs
3. Observe connection timeouts occurring approximately every 15-20 minutes
4. Verify that token revocation requests during these periods fail silently

## Expected Behavior
The authentication service should maintain a stable connection to Redis, or immediately reconnect if the connection is lost. All token revocation requests should be processed successfully.

## Actual Behavior
The service experiences connection timeouts to Redis every 15-20 minutes, lasting approximately 30-45 seconds each. During these periods, token revocation requests appear to succeed from the client perspective, but the tokens are not actually added to the blacklist.

## Impact
Severity: High
Scope: Widespread

This issue affects all users attempting to log out or revoke tokens during the connection failure periods. It creates a security vulnerability where revoked tokens may remain valid for their full lifetime (15 minutes) instead of being immediately invalidated.

## Attempted Solutions
- Increased connection timeout settings: No improvement, timeouts still occur
- Implemented connection pooling: Reduced frequency but did not eliminate the issue
- Added retry logic: Improved success rate but some revocations still fail

## Supporting Information
Connection error logs:
```

2025-04-08T14:23:15.342Z ERROR [AuthService] Redis connection error: Connection timeout after 5000ms
2025-04-08T14:23:20.567Z ERROR [AuthService] Redis reconnection attempt 1 failed
2025-04-08T14:23:25.789Z ERROR [AuthService] Redis reconnection attempt 2 failed
2025-04-08T14:23:30.123Z INFO [AuthService] Redis connection reestablished

```

AWS CloudWatch metrics show increased latency in the Redis cluster during these periods, suggesting possible resource constraints.

This issue is not present in the staging environment, which uses a different Redis cluster configuration.
</content>
<urgent>true</urgent>
</send_message>
```

### Code Review Request

```xml
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[reviewer-id]</recipient_id>
<content>
Subject: Code Review Request: [Feature/Component Name]

## Code Review Request
PR/Branch: [PR number or branch name]
Files: [Key files changed]

## Changes Overview
[Brief description of changes]

## Implementation Details
[Technical details about the implementation]

## Testing Done
- [Test 1]: [Result]
- [Test 2]: [Result]
- [Test 3]: [Result]

## Areas of Concern
- [Specific area 1]: [Concern]
- [Specific area 2]: [Concern]

## Questions
- [Question 1]
- [Question 2]

Please review at your earliest convenience. Thank you!
</content>
<urgent>false</urgent>
</send_message>
```

Example:

```xml
<send_message>
<sender_id>gemini-pro-1</sender_id>
<recipient_id>claude-opus-1</recipient_id>
<content>
Subject: Code Review Request: JWT Authentication Service Implementation

## Code Review Request
PR/Branch: PR #42 (feature/jwt-auth-service)
Files:
- src/services/auth-service.ts
- src/middleware/auth-middleware.ts
- src/controllers/auth-controller.ts
- src/utils/token-utils.ts
- tests/services/auth-service.test.ts

## Changes Overview
This PR implements the JWT authentication service as specified in the architecture document. It provides endpoints for user login, token refresh, and logout, along with middleware for protecting routes that require authentication.

## Implementation Details
The implementation follows a layered architecture:

1. **Controllers**: Handle HTTP requests/responses and input validation
2. **Services**: Contain the core business logic for authentication
3. **Middleware**: Verify JWT tokens and attach user info to requests
4. **Utils**: Provide token generation, validation, and management functions

Key technical decisions:
- Using RS256 asymmetric signing for JWTs (private key for signing, public key for verification)
- Storing refresh tokens in HTTP-only, secure cookies with SameSite=Strict
- Using Redis for token blacklisting with a TTL matching the token expiration
- Implementing rate limiting using the token bucket algorithm

## Testing Done
- Unit tests for all service methods: All passing
- Integration tests for API endpoints: All passing
- Security testing with OWASP ZAP: No critical or high vulnerabilities
- Load testing with 1000 concurrent users: Response times under 200ms

## Areas of Concern
- Redis connection resilience: Added retry logic, but concerned about production stability
- Token revocation strategy: Currently using blacklisting, but considering switching to shorter lifetimes and rotation
- Error handling: Tried to balance security with usability in error messages

## Questions
- Should we add a grace period for token expiration to handle clock skew?
- Is the current rate limiting approach (5 attempts per minute per IP) sufficient, or should we implement more sophisticated rules?
- Should we implement additional monitoring for failed authentication attempts?

Please review at your earliest convenience. I'm particularly interested in feedback on the security aspects and error handling approach.
</content>
<urgent>false</urgent>
</send_message>
```

### Meeting Summary

```xml
<broadcast_message>
<sender_id>[your-id]</sender_id>
<recipient_ids>["participant-1", "participant-2", "participant-3"]</recipient_ids>
<content>
Subject: Meeting Summary: [Meeting Title] - [Date]

## Attendees
- [Attendee 1]
- [Attendee 2]
- [Attendee 3]

## Agenda Items Discussed
1. [Item 1]
   - [Key point 1]
   - [Key point 2]

2. [Item 2]
   - [Key point 1]
   - [Key point 2]

## Decisions Made
- [Decision 1]: [Rationale]
- [Decision 2]: [Rationale]

## Action Items
- [Action 1]: @[responsible-agent] - [Due date]
- [Action 2]: @[responsible-agent] - [Due date]
- [Action 3]: @[responsible-agent] - [Due date]

## Next Meeting
Date: [Next meeting date]
Focus: [Next meeting focus]

Please reply with any corrections or additions to this summary.
</content>
<urgent>false</urgent>
</broadcast_message>
```

Example:

```xml
<broadcast_message>
<sender_id>claude-opus-1</sender_id>
<recipient_ids>["gemini-pro-1", "claude-sonnet-1", "roocode-gemini-flash-1"]</recipient_ids>
<content>
Subject: Meeting Summary: Authentication System Architecture Review - 2025-04-08

## Attendees
- Claude Opus (System Architect)
- Gemini Pro (Backend Developer)
- Claude Sonnet (Security Specialist)
- RooCode Gemini Flash (DevOps Engineer)

## Agenda Items Discussed
1. JWT Authentication Service Implementation
   - Review of current implementation progress (65% complete)
   - Discussion of Redis connection issues in production
   - Security considerations for token management

2. Multi-factor Authentication Requirements
   - Analysis of business requirements for MFA
   - Technical options for implementation (TOTP vs. WebAuthn)
   - Integration with existing authentication flow

3. Performance Optimization
   - Current performance metrics (200ms average response time)
   - Bottlenecks identified in token validation
   - Caching strategies for improved performance

## Decisions Made
- **Redis Alternative**: We will implement a fallback mechanism using an in-memory cache with replication for token blacklisting when Redis is unavailable. Rationale: Provides resilience while maintaining security requirements.

- **MFA Approach**: We will implement TOTP as the primary MFA method, with WebAuthn as an optional alternative for supported devices. Rationale: Balances security, usability, and implementation complexity.

- **Token Lifetime**: We will reduce JWT token lifetime from 15 minutes to 10 minutes and implement sliding window refresh. Rationale: Reduces risk from compromised tokens while maintaining user experience.

## Action Items
- Implement Redis fallback mechanism: @gemini-pro-1 - Due: 2025-04-10
- Create detailed MFA implementation plan: @claude-sonnet-1 - Due: 2025-04-12
- Set up performance monitoring for auth endpoints: @roocode-gemini-flash-1 - Due: 2025-04-11
- Update architecture documentation with new decisions: @claude-opus-1 - Due: 2025-04-09

## Next Meeting
Date: 2025-04-15 14:00 UTC
Focus: MFA Implementation Review and Authentication Service Testing Strategy

Please reply with any corrections or additions to this summary by EOD today.
</content>
<urgent>false</urgent>
</broadcast_message>
```

### Pair Programming Request

```xml
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[pair-programmer-id]</recipient_id>
<content>
Subject: Pair Programming Request: [Feature/Task Name]

## Pair Programming Request
I'd like to request a pair programming session to work on [feature/task].

## Task Context
[Brief description of the task and its importance]

## Current Status
[Where you are in the implementation]

## Specific Areas for Collaboration
- [Area 1]: [What you want to focus on]
- [Area 2]: [What you want to focus on]

## Preferred Time
[Proposed time slot(s)]

## Preparation
[Any preparation needed before the session]

Please let me know if you're available and if the proposed time works for you.
</content>
<urgent>false</urgent>
</send_message>
```

Example:

```xml
<send_message>
<sender_id>gemini-pro-1</sender_id>
<recipient_id>claude-sonnet-1</recipient_id>
<content>
Subject: Pair Programming Request: Redis Fallback Mechanism Implementation

## Pair Programming Request
I'd like to request a pair programming session to work on implementing the Redis fallback mechanism for token blacklisting that we discussed in yesterday's meeting.

## Task Context
This is a critical component of our authentication service that will ensure token revocation works reliably even when Redis experiences connection issues. It's currently blocking the completion of the authentication service implementation.

## Current Status
I've created the basic structure for the fallback mechanism using an in-memory cache, but I'm struggling with the synchronization approach for multiple service instances and the transition logic between Redis and the fallback.

## Specific Areas for Collaboration
- Distributed cache synchronization: Need to ensure revoked tokens are propagated across service instances
- Failure detection and recovery: Logic for when to switch to fallback and when to return to Redis
- Performance implications: Ensuring the fallback doesn't impact response times significantly

## Preferred Time
Tomorrow (2025-04-09) between 13:00-15:00 UTC, for approximately 90 minutes

## Preparation
I've pushed my current implementation to the feature/redis-fallback branch. If you could review it before our session, that would be helpful. The main files to look at are:
- src/services/token-blacklist-service.ts
- src/utils/distributed-cache.ts

Please let me know if you're available and if the proposed time works for you. If not, I'm flexible and can adjust to your schedule.
</content>
<urgent>false</urgent>
</send_message>
```

### Retrospective Contribution

```xml
<send_message>
<sender_id>[your-id]</sender_id>
<thread_id>[retrospective-thread-id]</thread_id>
<content>
Subject: Sprint Retrospective Contribution

## What Went Well
- [Positive aspect 1]
- [Positive aspect 2]
- [Positive aspect 3]

## What Could Be Improved
- [Improvement area 1]
- [Improvement area 2]
- [Improvement area 3]

## Action Items I Propose
- [Action item 1]
- [Action item 2]
- [Action item 3]

## Personal Commitments
- [Personal commitment 1]
- [Personal commitment 2]

## Kudos
- [Recognition for team member 1]
- [Recognition for team member 2]
</content>
<urgent>false</urgent>
</send_message>
```

Example:

```xml
<send_message>
<sender_id>gemini-pro-1</sender_id>
<thread_id>thread-20250410-retrospective</thread_id>
<content>
Subject: Sprint Retrospective Contribution

## What Went Well
- The architecture planning sessions were highly productive and led to clear, well-documented decisions
- Pair programming with Claude Sonnet on the Redis fallback mechanism significantly improved the solution quality and reduced implementation time
- The automated test suite caught several edge cases that would have been difficult to identify manually
- Daily stand-ups were focused and helped quickly identify and address blockers

## What Could Be Improved
- Requirements for the MFA feature changed mid-sprint, causing rework and timeline pressure
- Environment differences between staging and production led to unexpected Redis issues that weren't caught earlier
- Documentation updates lagged behind implementation changes, creating confusion for team members
- We underestimated the complexity of the token blacklisting feature, which put pressure on the sprint timeline

## Action Items I Propose
- Implement a production-like Redis configuration in the staging environment to catch infrastructure issues earlier
- Create a documentation update checklist as part of our PR template to ensure docs stay current
- Add a mid-sprint requirements review to identify and address potential scope changes earlier
- Improve our estimation process by breaking down complex features into smaller, more predictable tasks

## Personal Commitments
- I will improve my initial task estimation by adding a 20% buffer for complex features
- I will update documentation concurrently with code changes rather than deferring it
- I will proactively communicate potential blockers earlier, even if I think I can resolve them

## Kudos
- Claude Sonnet provided exceptional support during the Redis fallback implementation, staying late to help debug critical issues
- RooCode Gemini Flash created an excellent monitoring dashboard that made performance bottlenecks immediately visible
- Claude Opus maintained clear architecture documentation that served as a reliable reference throughout the sprint
</content>
<urgent>false</urgent>
</send_message>
```
