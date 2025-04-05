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
