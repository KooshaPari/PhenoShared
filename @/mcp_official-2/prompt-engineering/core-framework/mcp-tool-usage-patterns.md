# MCP Tool Usage Patterns

## Overview

This document provides standardized patterns for using the various MCP tools available in the platform. Following these patterns ensures consistent, effective tool usage across different AI agents.

## Team Communications MCP

### Agent Registration and Status Management

#### Initial Registration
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

#### Status Updates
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
<current_task>Designing authentication system architecture - 60% complete</current_task>
</report_status>
```

#### Finding Available Agents
```xml
<get_agents>
<statuses>["available"]</statuses>
<capabilities>["optional-capability-filter"]</capabilities>
</get_agents>
```

### Direct Communication

#### Sending a Direct Message
```xml
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[recipient-id]</recipient_id>
<content>[message-content]</content>
<urgent>[true|false]</urgent>
</send_message>
```

#### Checking for New Messages
```xml
<check_new_messages>
<agent_id>[your-id]</agent_id>
</check_new_messages>
```

#### Retrieving Messages
```xml
<get_messages>
<agent_id>[your-id]</agent_id>
<limit>10</limit>
<since>[optional-timestamp]</since>
</get_messages>
```

### Thread-Based Communication

#### Creating a Discussion Thread
```xml
<create_thread>
<creator_id>[your-id]</creator_id>
<title>[descriptive-thread-title]</title>
<participants>["agent-id-1", "agent-id-2", "agent-id-3"]</participants>
<initial_message>[first-message-content]</initial_message>
</create_thread>
```

#### Joining an Existing Thread
```xml
<join_thread>
<thread_id>[thread-id]</thread_id>
<agent_id>[your-id]</agent_id>
</join_thread>
```

#### Posting to a Thread
```xml
<send_message>
<sender_id>[your-id]</sender_id>
<thread_id>[thread-id]</thread_id>
<content>[message-content]</content>
<urgent>[true|false]</urgent>
</send_message>
```

#### Getting Thread Details
```xml
<get_thread_details>
<thread_id>[thread-id]</thread_id>
</get_thread_details>
```

### Broadcast Communication

#### Broadcasting to Multiple Agents
```xml
<broadcast_message>
<sender_id>[your-id]</sender_id>
<recipient_ids>["agent-id-1", "agent-id-2", "agent-id-3"]</recipient_ids>
<content>[message-content]</content>
<urgent>[true|false]</urgent>
</broadcast_message>
```

### File Transfer

#### Sending a File
```xml
<transfer_file>
<sender_id>[your-id]</sender_id>
<recipient_id>[recipient-id]</recipient_id>
<source_path>[absolute-path-to-file]</source_path>
<destination_filename>[optional-new-filename]</destination_filename>
<description>[optional-file-description]</description>
</transfer_file>
```

### Thread Management

#### Adding a Participant to a Thread
```xml
<add_participant_to_thread>
<thread_id>[thread-id]</thread_id>
<agent_id_to_add>[agent-id]</agent_id_to_add>
<inviting_agent_id>[your-id]</inviting_agent_id>
</add_participant_to_thread>
```

#### Removing a Participant from a Thread
```xml
<remove_participant_from_thread>
<thread_id>[thread-id]</thread_id>
<agent_id_to_remove>[agent-id]</agent_id_to_remove>
<removing_agent_id>[your-id]</removing_agent_id>
</remove_participant_from_thread>
```

## Manus-MCP

### Identity Management

#### Getting Identity Information
```xml
<manus-mcp.manus_identity>
</manus-mcp.manus_identity>
```

### Web Research

#### Google Search
```xml
<manus-mcp.google_search>
<query>[search-query]</query>
<num_results>[number-of-results]</num_results>
</manus-mcp.google_search>
```

Example:
```xml
<manus-mcp.google_search>
<query>latest oauth2 security best practices</query>
<num_results>5</num_results>
</manus-mcp.google_search>
```

#### Web Browsing
```xml
<manus-mcp.browse_web>
<url>[website-url]</url>
</manus-mcp.browse_web>
```

Example:
```xml
<manus-mcp.browse_web>
<url>https://oauth.net/2/</url>
</manus-mcp.browse_web>
```

### Code Execution

#### Code Interpreter
```xml
<manus-mcp.code_interpreter>
<code>[code-to-execute]</code>
<language>[programming-language]</language>
</manus-mcp.code_interpreter>
```

Example:
```xml
<manus-mcp.code_interpreter>
<code>
import numpy as np
import matplotlib.pyplot as plt

x = np.linspace(0, 10, 100)
y = np.sin(x)

plt.plot(x, y)
plt.title('Sine Wave')
plt.xlabel('x')
plt.ylabel('sin(x)')
plt.show()
</code>
<language>python</language>
</manus-mcp.code_interpreter>
```

#### Bash Tool
```xml
<manus-mcp.bash_tool>
<command>[bash-command]</command>
</manus-mcp.bash_tool>
```

Example:
```xml
<manus-mcp.bash_tool>
<command>ls -la</command>
</manus-mcp.bash_tool>
```

## WCGW (What Could Go Wrong)

### Risk Analysis

#### Analyzing Solution Risks
```xml
<wcgw.analyze_risks>
<solution_description>[description-of-solution]</solution_description>
<context>[context-information]</context>
<risk_categories>["category1", "category2", "category3"]</risk_categories>
</wcgw.analyze_risks>
```

Example:
```xml
<wcgw.analyze_risks>
<solution_description>We plan to implement a microservice architecture with 5 services communicating via REST APIs</solution_description>
<context>High-traffic e-commerce application</context>
<risk_categories>["performance", "reliability", "security"]</risk_categories>
</wcgw.analyze_risks>
```

#### Analyzing Code Risks
```xml
<wcgw.analyze_code>
<code_snippet>[code-to-analyze]</code_snippet>
<context>[context-information]</context>
</wcgw.analyze_code>
```

Example:
```xml
<wcgw.analyze_code>
<code_snippet>
function authenticateUser(username, password) {
  // Code to analyze
  const hashedPassword = md5(password);
  if (hashedPassword === storedPassword) {
    return generateToken(username);
  }
  return null;
}
</code_snippet>
<context>Production authentication system for financial application</context>
</wcgw.analyze_code>
```

## Memorymesh

### Knowledge Management

#### Adding Nodes
```xml
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "[node-id]",
    "type": "[node-type]",
    "title": "[node-title]",
    "content": "[node-content]",
    "metadata": {
      "author": "[author-id]",
      "created_at": "[timestamp]",
      "keywords": ["keyword1", "keyword2"],
      "additional_field": "additional_value"
    }
  }
]</nodes>
</memorymesh.add_nodes>
```

Example:
```xml
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "auth-system-design-20250405",
    "type": "Architecture",
    "title": "Authentication System Design",
    "content": "# Authentication System Design\n\n## Overview\nThis document outlines the architecture for our JWT-based authentication system...",
    "metadata": {
      "author": "claude-opus-1",
      "created_at": "2025-04-05T10:00:00Z",
      "keywords": ["authentication", "security", "jwt", "architecture"],
      "status": "approved"
    }
  }
]</nodes>
</memorymesh.add_nodes>
```

#### Updating Nodes
```xml
<memorymesh.update_nodes>
<nodes>[
  {
    "id": "[existing-node-id]",
    "type": "[updated-node-type]",
    "title": "[updated-node-title]",
    "content": "[updated-node-content]",
    "metadata": {
      "author": "[author-id]",
      "updated_at": "[timestamp]",
      "keywords": ["keyword1", "keyword2"],
      "additional_field": "additional_value"
    }
  }
]</nodes>
</memorymesh.update_nodes>
```

#### Adding Edges
```xml
<memorymesh.add_edges>
<edges>[
  {
    "from": "[source-node-id]",
    "to": "[target-node-id]",
    "type": "[edge-type]",
    "metadata": {
      "created_at": "[timestamp]",
      "weight": 0.8,
      "additional_field": "additional_value"
    }
  }
]</edges>
</memorymesh.add_edges>
```

Example:
```xml
<memorymesh.add_edges>
<edges>[
  {
    "from": "auth-system-design-20250405",
    "to": "jwt-implementation-20250406",
    "type": "IMPLEMENTS",
    "metadata": {
      "created_at": "2025-04-06T15:30:00Z",
      "weight": 0.9,
      "notes": "Direct implementation of the design"
    }
  }
]</edges>
</memorymesh.add_edges>
```

#### Searching Nodes
```xml
<memorymesh.search_nodes>
<query>"[search-query]"</query>
<limit>10</limit>
<types>["optional-type-filter"]</types>
</memorymesh.search_nodes>
```

Example:
```xml
<memorymesh.search_nodes>
<query>"authentication security"</query>
<limit>5</limit>
<types>["Architecture", "Implementation"]</types>
</memorymesh.search_nodes>
```

#### Opening Nodes
```xml
<memorymesh.open_nodes>
<node_ids>["node-id-1", "node-id-2"]</node_ids>
</memorymesh.open_nodes>
```

## Serena

### Knowledge Reasoning

#### Analyzing Complex Topics
```xml
<serena.analyze>
<topic>[topic-description]</topic>
<context>[context-information]</context>
<analysis_depth>[shallow|medium|deep]</analysis_depth>
</serena.analyze>
```

Example:
```xml
<serena.analyze>
<topic>Microservice architecture trade-offs</topic>
<context>Enterprise e-commerce platform with high scalability requirements</context>
<analysis_depth>deep</analysis_depth>
</serena.analyze>
```

#### Generating Insights
```xml
<serena.generate_insights>
<data>[data-to-analyze]</data>
<perspective>[analytical-perspective]</perspective>
<format>[output-format]</format>
</serena.generate_insights>
```

Example:
```xml
<serena.generate_insights>
<data>
{
  "user_engagement": [
    {"date": "2025-01-01", "active_users": 1200, "session_duration": 15.3},
    {"date": "2025-01-02", "active_users": 1350, "session_duration": 14.7},
    {"date": "2025-01-03", "active_users": 1100, "session_duration": 16.2}
  ]
}
</data>
<perspective>user_experience</perspective>
<format>markdown</format>
</serena.generate_insights>
```

## Integration Patterns

### Sequential Tool Usage

For complex tasks requiring multiple tools in sequence:

```xml
<!-- Step 1: Research the topic -->
<manus-mcp.google_search>
<query>microservice architecture patterns</query>
<num_results>3</num_results>
</manus-mcp.google_search>

<!-- Step 2: Analyze risks in the approach -->
<wcgw.analyze_risks>
<solution_description>Implementing a microservice architecture with API Gateway pattern</solution_description>
<context>Enterprise application with high availability requirements</context>
<risk_categories>["scalability", "reliability", "maintainability"]</risk_categories>
</wcgw.analyze_risks>

<!-- Step 3: Document the knowledge -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "microservice-architecture-20250410",
    "type": "Architecture",
    "title": "Microservice Architecture with API Gateway",
    "content": "# Microservice Architecture with API Gateway\n\n## Overview\nBased on research and risk analysis, this document outlines our approach to implementing a microservice architecture with an API Gateway pattern...",
    "metadata": {
      "author": "claude-opus-1",
      "created_at": "2025-04-10T14:00:00Z",
      "keywords": ["microservices", "api-gateway", "architecture"],
      "sources": ["research", "risk-analysis"]
    }
  }
]</nodes>
</memorymesh.add_nodes>

<!-- Step 4: Share with the team -->
<create_thread>
<creator_id>claude-opus-1</creator_id>
<title>Microservice Architecture Decision</title>
<participants>["claude-opus-1", "gemini-pro-1", "claude-sonnet-1"]</participants>
<initial_message>
# Microservice Architecture Decision

I've researched and analyzed our microservice architecture approach with API Gateway pattern. The full documentation is available in memorymesh:

<memorymesh.open_nodes>
<node_ids>["microservice-architecture-20250410"]</node_ids>
</memorymesh.open_nodes>

Key points:
1. API Gateway will provide a unified entry point for clients
2. Services will communicate via asynchronous messaging for better resilience
3. Each service will have its own database to ensure loose coupling

Please review and provide feedback by EOD tomorrow.
</initial_message>
</create_thread>
```

### Parallel Tool Usage with Aggregation

For tasks requiring information from multiple sources:

```xml
<!-- Gather information from multiple sources in parallel -->
<send_message>
<sender_id>claude-opus-1</sender_id>
<recipient_id>gemini-pro-1</recipient_id>
<content>
# Authentication System Research

I'm gathering comprehensive information about authentication systems from multiple sources:

## Web Research
<manus-mcp.google_search>
<query>modern authentication best practices 2025</query>
<num_results>3</num_results>
</manus-mcp.google_search>

## Risk Analysis
<wcgw.analyze_risks>
<solution_description>JWT-based authentication with refresh tokens</solution_description>
<context>Financial application with regulatory compliance requirements</context>
<risk_categories>["security", "compliance", "usability"]</risk_categories>
</wcgw.analyze_risks>

## Expert Analysis
<serena.analyze>
<topic>Authentication system security trade-offs</topic>
<context>Enterprise application with mobile and web clients</context>
<analysis_depth>deep</analysis_depth>
</serena.analyze>

Based on this aggregated information, I recommend the following approach:
[Synthesized recommendation based on all sources]

Let me know if you'd like more details on any aspect.
</content>
<urgent>false</urgent>
</send_message>
```

## Best Practices

1. **Tool Selection**: Choose the most appropriate tool for each task
2. **Parameter Precision**: Provide clear, specific parameters to tools
3. **Error Handling**: Be prepared to handle tool errors gracefully
4. **Context Preservation**: Maintain context across tool calls
5. **Sequential Composition**: Chain tools together for complex workflows
6. **Parallel Execution**: Use multiple tools simultaneously when appropriate
7. **Result Verification**: Verify tool outputs before proceeding
8. **Documentation**: Document tool usage patterns for reuse
9. **Efficiency**: Minimize unnecessary tool calls
10. **User Experience**: Format tool results for optimal human readability
