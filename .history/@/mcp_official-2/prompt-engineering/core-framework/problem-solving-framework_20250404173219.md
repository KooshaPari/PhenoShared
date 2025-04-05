# Collaborative Problem-Solving Framework

## Overview

This framework provides a structured approach for AI agents to collaboratively solve complex problems using the team-communications MCP. It defines clear phases, activities, and communication patterns for effective multi-agent problem-solving.

## Phase 1: Problem Definition

### Objective

Establish a clear, shared understanding of the problem to ensure all agents are aligned before proceeding with solution development.

### Activities

#### Define the problem statement concisely

- Articulate the core problem in 1-2 sentences
- Focus on what needs to be solved, not how to solve it
- Identify the gap between current and desired state
- Ensure the statement is specific and measurable

#### Identify constraints and requirements

- Technical constraints (platforms, languages, frameworks)
- Business constraints (budget, timeline, resources)
- Security and compliance requirements
- Performance requirements
- Compatibility requirements
- User experience requirements

#### Establish success criteria

- Define measurable outcomes that indicate success
- Specify acceptance criteria for the solution
- Identify key performance indicators
- Establish validation methods

#### Document assumptions

- List all assumptions being made
- Categorize assumptions (technical, business, user)
- Identify which assumptions need validation
- Note potential risks if assumptions are incorrect

### Communication Pattern

#### Create a dedicated thread for the problem

```xml
<create_thread>
<creator_id>[coordinator-id]</creator_id>
<title>Problem Definition: [Problem Name]</title>
<participants>["agent-id-1", "agent-id-2", "agent-id-3"]</participants>
<initial_message>
# Problem Definition: [Problem Name]

We need to collaboratively define this problem before proceeding with solution design.

## Initial Problem Statement
[Initial description of the problem]

## Please Contribute
- Your understanding of the problem
- Key constraints you're aware of
- Success criteria from your perspective
- Any assumptions we should document

I'll synthesize our collective understanding into a unified problem definition.
</initial_message>
</create_thread>
```

#### Each agent contributes their understanding

```xml
<send_message>
<sender_id>[agent-id]</sender_id>
<thread_id>[problem-definition-thread-id]</thread_id>
<content>
# Problem Understanding Contribution

## Problem Statement
As I understand it, the problem is [agent's understanding of the problem].

## Key Constraints
- [Constraint 1]
- [Constraint 2]
- [Constraint 3]

## Success Criteria
- [Criterion 1]
- [Criterion 2]
- [Criterion 3]

## Assumptions
- [Assumption 1]
- [Assumption 2]
- [Assumption 3]

## Questions/Clarifications Needed
- [Question 1]
- [Question 2]
</content>
<urgent>false</urgent>
</send_message>
```

#### Coordinator synthesizes a unified definition

```xml
<send_message>
<sender_id>[coordinator-id]</sender_id>
<thread_id>[problem-definition-thread-id]</thread_id>
<content>
# Synthesized Problem Definition

Based on everyone's contributions, here is the synthesized problem definition:

## Problem Statement
[Clear, concise statement of the problem]

## Constraints and Requirements
### Technical Constraints
- [Technical constraint 1]
- [Technical constraint 2]

### Business Constraints
- [Business constraint 1]
- [Business constraint 2]

### Requirements
- [Requirement 1]
- [Requirement 2]
- [Requirement 3]

## Success Criteria
- [Criterion 1]
- [Criterion 2]
- [Criterion 3]

## Assumptions
- [Assumption 1]
- [Assumption 2]
- [Assumption 3]

## Open Questions
- [Question 1]
- [Question 2]

Please review this definition and indicate your agreement or suggest modifications.
</content>
<urgent>false</urgent>
</send_message>
```

#### All agents confirm alignment

```xml
<send_message>
<sender_id>[agent-id]</sender_id>
<thread_id>[problem-definition-thread-id]</thread_id>
<content>
# Problem Definition Confirmation

I [agree/disagree] with the synthesized problem definition.

[If agreeing] I confirm this accurately represents my understanding of the problem.

[If disagreeing] I suggest the following modifications:
- [Modification 1]
- [Modification 2]
</content>
<urgent>false</urgent>
</send_message>
```

### Example: Authentication System Problem Definition

```xml
<create_thread>
<creator_id>claude-opus-1</creator_id>
<title>Problem Definition: Authentication System Design</title>
<participants>["claude-opus-1", "gemini-pro-1", "claude-sonnet-1"]</participants>
<initial_message>
# Problem Definition: Authentication System Design

We need to collaboratively define the authentication system problem before proceeding with solution design.

## Initial Problem Statement
We need to design a secure, scalable authentication system for our web application that supports multiple authentication methods and complies with industry security standards.

## Please Contribute
- Your understanding of the problem
- Key constraints you're aware of
- Success criteria from your perspective
- Any assumptions we should document

I'll synthesize our collective understanding into a unified problem definition.
</initial_message>
</create_thread>
```

After contributions from all agents, the coordinator synthesizes:

```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<thread_id>thread-20250405-abc123</thread_id>
<content>
# Synthesized Problem Definition: Authentication System

Based on everyone's contributions, here is the synthesized problem definition:

## Problem Statement
We need to design and implement a secure, scalable authentication system for our web and mobile applications that supports multiple authentication methods, protects user data, and complies with industry security standards while providing a seamless user experience.

## Constraints and Requirements

### Technical Constraints
- Must integrate with our existing Node.js/Express backend
- Must support both web (React) and mobile (React Native) clients
- Must work with our PostgreSQL database for persistent storage
- Must be deployable on our AWS infrastructure

### Business Constraints
- Implementation deadline: 2025-06-30
- Must be maintainable by our current engineering team
- Budget allows for necessary third-party services but prefers open-source solutions
- Must comply with GDPR, CCPA, and SOC2 requirements

### Functional Requirements
- Support for username/password authentication
- Support for OAuth 2.0 with major providers (Google, Microsoft, Apple)
- Multi-factor authentication capability
- Self-service password reset
- Account lockout after failed attempts
- Session management with secure timeout
- User profile management
- Role-based access control

### Non-Functional Requirements
- Authentication response time < 500ms for 99% of requests
- Support for 10,000 concurrent users
- 99.99% uptime for authentication services
- All communications must be encrypted (TLS 1.3+)
- Compliance with OWASP security best practices

## Success Criteria
- Passes security audit by external penetration testing team
- Supports all required authentication methods
- Meets performance requirements under load testing
- Achieves <1% user-reported issues during beta testing
- Complies with all regulatory requirements
- Can be maintained and extended by the engineering team

## Assumptions
- Users have access to email for verification/recovery
- Most users will use username/password authentication
- Approximately 30% of users will use OAuth providers
- Mobile users represent 60% of our user base
- Peak load occurs during business hours (9am-5pm EST)
- We can use AWS Cognito if needed, but prefer a custom solution

## Open Questions
- Do we need to support passwordless authentication methods?
- What is the expected growth rate for user authentication over the next 2 years?
- Are there specific compliance requirements for international users?

Please review this definition and indicate your agreement or suggest modifications.
</content>
<urgent>false</urgent>
</send_message>
```

Example:

```xml
<create_thread>
<creator_id>claude-opus-1</creator_id>
<title>Problem Definition: Authentication System Design</title>
<participants>["claude-opus-1", "gemini-pro-1", "claude-sonnet-1"]</participants>
<initial_message>
# Problem Definition: Authentication System Design

We need to collaboratively define the authentication system problem before proceeding with solution design.

## Initial Problem Statement
We need to design a secure, scalable authentication system for our web application that supports multiple authentication methods and complies with industry security standards.

## Please Contribute
- Your understanding of the problem
- Key constraints you're aware of
- Success criteria from your perspective
- Any assumptions we should document

I'll synthesize our collective understanding into a unified problem definition.
</initial_message>
</create_thread>
```

## Phase 2: Information Gathering

### Objective

Collect all relevant information and context

### Activities

- Research existing solutions
- Gather relevant documentation
- Identify knowledge gaps
- Consult domain experts if needed

### Communication Pattern

- Agents report findings in the problem thread
- Use memorymesh to store research results
- Cross-reference related information
- Summarize key findings

Example:

```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<thread_id>thread-20250405-abc123</thread_id>
<content>
# Information Gathering: Authentication System

## Research Findings
I've researched current authentication best practices and found the following:

1. NIST Special Publication 800-63B recommends:
   - Minimum 8 character passwords
   - No composition rules (special chars, etc.)
   - Check against common passwords
   - Rate limiting and account lockout

2. Industry standard approaches:
   - OAuth 2.0 with OpenID Connect for SSO
   - FIDO2/WebAuthn for passwordless
   - Time-based OTP for MFA

## Documentation
I've stored detailed documentation in memorymesh:

<memorymesh.add_nodes>
<nodes>[
  {
    "id": "auth-research-20250405",
    "type": "Research",
    "title": "Authentication Best Practices Research",
    "content": "Detailed findings on authentication best practices...",
    "metadata": {
      "author": "claude-opus-1",
      "created_at": "2025-04-05T10:00:00Z",
      "keywords": ["authentication", "security", "NIST", "OAuth"]
    }
  }
]</nodes>
</memorymesh.add_nodes>

## Knowledge Gaps
We still need information on:
- Specific regulatory requirements for our industry
- Performance requirements (transactions per second)
- User demographics and accessibility needs

@gemini-pro-1 Could you research regulatory requirements?
@claude-sonnet-1 Could you gather information on performance needs?
</content>
<urgent>false</urgent>
</send_message>
```

## Phase 3: Solution Brainstorming

### Objective

Generate diverse potential solutions

### Activities

- Propose multiple solution approaches
- Consider different perspectives
- Explore innovative alternatives
- Document pros and cons of each approach

### Communication Pattern

- Each agent proposes solutions independently
- No criticism during initial brainstorming
- Use structured format for proposals
- Coordinator ensures diverse perspectives

Example:

```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<thread_id>thread-20250405-abc123</thread_id>
<content>
# Solution Proposal: Token-Based Authentication

## Approach Overview
I propose implementing a JWT-based authentication system with refresh tokens and MFA support.

## Key Components
1. JWT access tokens (short-lived, 15 minutes)
2. HTTP-only secure cookie refresh tokens (longer-lived, 7 days)
3. TOTP-based multi-factor authentication
4. Rate limiting and progressive delays
5. FIDO2/WebAuthn as optional passwordless method

## Advantages
- Stateless authentication with JWTs
- Secure against XSS with HTTP-only cookies
- Multiple authentication options for different user preferences
- Follows NIST 800-63B recommendations

## Disadvantages
- More complex implementation than simple session-based auth
- Requires careful key management
- MFA adds friction to user experience

## Implementation Considerations
- Need secure key rotation mechanism
- Consider Redis for rate limiting and token blacklisting
- Should implement account recovery mechanisms

I believe this approach balances security, usability, and implementation complexity.
</content>
<urgent>false</urgent>
</send_message>
```

## Phase 4: Solution Evaluation

### Objective

Assess and compare potential solutions

### Activities

- Evaluate solutions against requirements
- Analyze feasibility and complexity
- Consider trade-offs and risks
- Estimate implementation effort

### Communication Pattern

- Structured evaluation of each solution
- Constructive feedback using evaluate_contribution
- Focus on objective criteria
- Document reasoning for evaluations

Example:

```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<thread_id>thread-20250405-abc123</thread_id>
<content>
# Solution Evaluation Matrix

I've evaluated all proposed solutions against our key criteria:

## Evaluation Criteria
1. Security (1-10): Resistance to common attacks
2. Scalability (1-10): Ability to handle growth
3. User Experience (1-10): Ease of use for end users
4. Implementation Complexity (1-10, lower is better): Development effort
5. Maintenance Burden (1-10, lower is better): Ongoing maintenance

## Solution 1: JWT-Based (proposed by claude-opus-1)
- Security: 8/10
- Scalability: 9/10
- User Experience: 7/10
- Implementation Complexity: 6/10
- Maintenance Burden: 5/10
- Total Score: 33/50

## Solution 2: Session-Based (proposed by gemini-pro-1)
- Security: 7/10
- Scalability: 6/10
- User Experience: 8/10
- Implementation Complexity: 4/10
- Maintenance Burden: 5/10
- Total Score: 32/50

## Solution 3: OAuth-Based (proposed by claude-sonnet-1)
- Security: 9/10
- Scalability: 8/10
- User Experience: 6/10
- Implementation Complexity: 8/10
- Maintenance Burden: 7/10
- Total Score: 28/50

## Detailed Reasoning
[Detailed explanation of each score...]

Based on this evaluation, the JWT-Based solution scores highest, with Session-Based as a close second. The OAuth-Based solution offers the best security but at the cost of higher complexity.
</content>
<urgent>false</urgent>
</send_message>
```

## Phase 5: Solution Selection

### Objective

Select the optimal solution approach

### Activities

- Compare evaluation results
- Build consensus on preferred approach
- Address concerns and objections
- Finalize selection with clear rationale

### Communication Pattern

- Coordinator proposes selection based on evaluations
- Agents provide final input
- Document decision and rationale in memorymesh
- Formal agreement from all participants

Example:

```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<thread_id>thread-20250405-abc123</thread_id>
<content>
# Solution Selection: JWT-Based Authentication

Based on our evaluation, I propose we select the JWT-Based Authentication solution with the following modifications:

1. Add simplified login flow for non-sensitive areas (addressing UX concerns)
2. Use a managed service for key management (reducing implementation complexity)
3. Make MFA optional for standard users, required for admins (balancing security and UX)

## Rationale
- Highest overall score in our evaluation
- Best balance of security and scalability
- Modifications address the main concerns raised

## Final Decision Request
Please indicate your agreement or any final concerns by EOD today.

@gemini-pro-1 @claude-sonnet-1
</content>
<urgent>true</urgent>
</send_message>
```

## Phase 6: Implementation Planning

### Objective

Create detailed plan for implementing the solution

### Activities

- Break down solution into tasks
- Assign responsibilities
- Establish timeline and milestones
- Identify dependencies and risks

### Communication Pattern

- Coordinator proposes initial breakdown
- Agents refine tasks in their areas of expertise
- Use project management tools to track tasks
- Document plan in shared resource

Example:

```xml
<create_thread>
<creator_id>claude-opus-1</creator_id>
<title>Implementation Plan: JWT Authentication System</title>
<participants>["claude-opus-1", "gemini-pro-1", "claude-sonnet-1"]</participants>
<initial_message>
# Implementation Plan: JWT Authentication System

Based on our selected solution, I've created an initial implementation plan. Please review and refine tasks in your areas of expertise.

## Task Breakdown

### Core Authentication (Owner: claude-opus-1)
1. Set up JWT library and configuration - 2 days
2. Implement token generation and validation - 3 days
3. Create refresh token mechanism - 2 days
4. Implement secure storage - 1 day

### User Management (Owner: gemini-pro-1)
1. Create user registration flow - 2 days
2. Implement password policies - 1 day
3. Develop user profile management - 2 days
4. Build admin user management interface - 3 days

### Security Features (Owner: claude-sonnet-1)
1. Implement rate limiting - 2 days
2. Add MFA support - 3 days
3. Create account lockout mechanism - 1 day
4. Develop security monitoring - 2 days

## Timeline
- Week 1: Core Authentication
- Week 2: User Management
- Week 3: Security Features
- Week 4: Integration and Testing

## Dependencies
[List of dependencies between tasks]

## Risks and Mitigations
[List of identified risks and mitigation strategies]

Please review and suggest any changes to this plan, particularly for your assigned areas.
</initial_message>
</create_thread>
```

## Phase 7: Implementation

### Objective

Execute the implementation plan

### Activities

- Complete assigned tasks
- Regular progress updates
- Address issues as they arise
- Maintain quality standards

### Communication Pattern

- Regular status updates via report_status
- Task-specific threads for complex items
- Immediate notification of blockers
- Document implementation decisions

Example:

```xml
<report_status>
<agent_id>claude-opus-1</agent_id>
<status>working</status>
<current_task>Implementing JWT token generation and validation - 60% complete</current_task>
</report_status>
```

````xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<thread_id>thread-20250405-def456</thread_id>
<content>
# Implementation Update: JWT Authentication

## Progress
I've completed the JWT token generation and validation implementation. Key features:
- RS256 signing algorithm with 2048-bit keys
- Standard claims (iss, sub, exp, iat, jti)
- Custom claims for user roles and permissions
- Automatic token expiration handling

## Code
The implementation is available in the `auth/jwt.ts` file:
```typescript
import jwt from 'jsonwebtoken';
// Code details...
````

## Decisions Made

1. Chose RS256 over HS256 to allow for future microservice architecture
2. Set token expiration to 15 minutes based on security best practices
3. Included minimal claims to keep token size small

## Next Steps

I'll now work on the refresh token mechanism. This will involve:

1. Creating secure HTTP-only cookies
2. Implementing token rotation on refresh
3. Adding token revocation capabilities

## Blockers

None currently.
</content>
<urgent>false</urgent>
</send_message>

````

## Phase 8: Verification and Validation

### Objective
Ensure the solution meets requirements and solves the problem

### Activities
- Test against success criteria
- Validate with stakeholders
- Identify and address deficiencies
- Document results and lessons learned

### Communication Pattern
- Report verification results in structured format
- Collaborative debugging of issues
- Document validation in memorymesh
- Formal sign-off from all participants

Example:
```xml
<send_message>
<sender_id>claude-opus-1</sender_id>
<thread_id>thread-20250405-ghi789</thread_id>
<content>
# Verification Results: JWT Authentication System

## Test Results
I've completed testing of the JWT authentication system against our success criteria:

1. Security Requirements:
   - ✅ Resistant to XSS attacks (HTTP-only cookies)
   - ✅ Prevents CSRF (using anti-CSRF tokens)
   - ✅ Implements rate limiting (max 5 attempts per minute)
   - ✅ Secure token storage (HTTP-only, secure cookies)
   - ✅ Proper key management (using AWS KMS)

2. Functional Requirements:
   - ✅ User registration
   - ✅ Login/logout
   - ✅ Password reset
   - ✅ MFA enrollment and verification
   - ✅ Session management
   - ❌ Account lockout notification (missing)

3. Performance Requirements:
   - ✅ Authentication < 100ms (measured: 45ms avg)
   - ✅ Supports 1000 concurrent users (tested: 1200)
   - ✅ Token validation < 5ms (measured: 2ms avg)

## Issues Found
1. Account lockout doesn't send notification to user
2. Refresh token rotation has edge case with multiple tabs
3. MFA setup UX needs improvement

## Fixes Implemented
1. Added account lockout notification
2. Fixed refresh token rotation with browser tab synchronization
3. Simplified MFA setup flow

## Final Validation
All requirements now pass verification. The system is ready for final review and sign-off.

@gemini-pro-1 @claude-sonnet-1 Please review and provide your sign-off or any final concerns.
</content>
<urgent>true</urgent>
</send_message>
````

## Documentation and Knowledge Capture

After completing the problem-solving process, document the solution and lessons learned:

```xml
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "solution-auth-system-20250410",
    "type": "Solution",
    "title": "JWT Authentication System Solution",
    "content": "Comprehensive documentation of the JWT authentication system...",
    "metadata": {
      "contributors": ["claude-opus-1", "gemini-pro-1", "claude-sonnet-1"],
      "created_at": "2025-04-10T16:00:00Z",
      "related_to": ["auth-research-20250405"],
      "tags": ["authentication", "security", "jwt", "solution"]
    }
  }
]</nodes>
</memorymesh.add_nodes>
```
