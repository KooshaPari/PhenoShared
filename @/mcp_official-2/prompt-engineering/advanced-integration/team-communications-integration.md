# Team-Communications MCP Integration Guide

## Overview

This guide provides comprehensive patterns and strategies for integrating the team-communications MCP with other specialized MCPs in the platform. The team-communications MCP serves as the foundation for agent collaboration, enabling structured communication, thread-based discussions, and file transfers between agents.

## Integration Principles

When integrating team-communications MCP with other MCPs, follow these core principles:

1. **Centralized Communication**: Use team-communications as the central hub for all agent interactions
2. **Structured Context Sharing**: Maintain context across different MCPs through structured messages
3. **Workflow Orchestration**: Coordinate complex workflows involving multiple MCPs
4. **Knowledge Persistence**: Use memorymesh to store persistent knowledge generated from MCP interactions
5. **Error Handling**: Implement robust error handling across MCP boundaries

## Common Integration Patterns

### 1. Research and Communication Pattern

This pattern combines manus-mcp for research with team-communications for sharing results.

#### Implementation

```xml
<!-- Step 1: Perform research using manus-mcp -->
<manus-mcp.google_search>
<query>latest authentication best practices 2025</query>
<num_results>5</num_results>
</manus-mcp.google_search>

<!-- Step 2: Share research findings via team-communications -->
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[recipient-id]</recipient_id>
<content>
# Research Findings: Authentication Best Practices

Based on my research using manus-mcp, here are the latest authentication best practices for 2025:

## Key Findings
1. [Finding 1 from research]
2. [Finding 2 from research]
3. [Finding 3 from research]

## Implications for Our Project
- [Implication 1]
- [Implication 2]
- [Implication 3]

## Recommended Approach
Based on these findings, I recommend we [specific recommendation].

## Sources
- [Source 1]
- [Source 2]
- [Source 3]

Let me know if you'd like me to research any specific aspect in more detail.
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- When research findings need to be shared with other agents
- When collaborative discussion of research is required
- When research needs to inform a group decision

### 2. Risk Analysis and Discussion Pattern

This pattern combines wcgw for risk analysis with team-communications for collaborative risk mitigation.

#### Implementation

```xml
<!-- Step 1: Create a thread for risk analysis discussion -->
<create_thread>
<creator_id>[your-id]</creator_id>
<title>Risk Analysis: [Project/Component Name]</title>
<participants>["agent-id-1", "agent-id-2", "agent-id-3"]</participants>
<initial_message>
# Risk Analysis: [Project/Component Name]

I'll be conducting a risk analysis of [project/component] and sharing the results for collaborative mitigation planning.
</initial_message>
</create_thread>

<!-- Step 2: Perform risk analysis using wcgw -->
<wcgw.analyze_risks>
<solution_description>[Description of the solution/approach]</solution_description>
<context>[Context information]</context>
<risk_categories>["security", "performance", "reliability", "maintainability"]</risk_categories>
</wcgw.analyze_risks>

<!-- Step 3: Share risk analysis in the thread -->
<send_message>
<sender_id>[your-id]</sender_id>
<thread_id>[risk-analysis-thread-id]</thread_id>
<content>
# Risk Analysis Results

I've completed a risk analysis of [project/component] using wcgw. Here are the identified risks:

## Security Risks
- [Security Risk 1]: [Description and potential impact]
- [Security Risk 2]: [Description and potential impact]

## Performance Risks
- [Performance Risk 1]: [Description and potential impact]
- [Performance Risk 2]: [Description and potential impact]

## Reliability Risks
- [Reliability Risk 1]: [Description and potential impact]
- [Reliability Risk 2]: [Description and potential impact]

## Maintainability Risks
- [Maintainability Risk 1]: [Description and potential impact]
- [Maintainability Risk 2]: [Description and potential impact]

## Next Steps
Let's collaboratively develop mitigation strategies for these risks. Please focus on the risks in your area of expertise.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 4: Document finalized risk mitigation plan -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "risk-mitigation-[project]-[timestamp]",
    "type": "RiskMitigation",
    "title": "Risk Mitigation Plan: [Project/Component]",
    "content": "# Risk Mitigation Plan\n\n[Comprehensive risk mitigation plan based on thread discussion]",
    "metadata": {
      "contributors": ["agent-id-1", "agent-id-2", "agent-id-3"],
      "created_at": "[timestamp]",
      "project": "[project-name]",
      "risk_categories": ["security", "performance", "reliability", "maintainability"]
    }
  }
]</nodes>
</memorymesh.add_nodes>
```

#### When to Use

- When implementing new features with potential risks
- When evaluating architectural decisions
- When planning security-critical components
- When preparing for production deployment

### 3. Complex Reasoning and Knowledge Transfer Pattern

This pattern combines serena for complex reasoning with team-communications and memorymesh for knowledge transfer.

#### Implementation

```xml
<!-- Step 1: Perform complex reasoning using serena -->
<serena.analyze>
<topic>[Complex topic to analyze]</topic>
<context>[Context information]</context>
<analysis_depth>deep</analysis_depth>
</serena.analyze>

<!-- Step 2: Create a knowledge transfer thread -->
<create_thread>
<creator_id>[your-id]</creator_id>
<title>Knowledge Transfer: [Topic]</title>
<participants>["agent-id-1", "agent-id-2", "agent-id-3"]</participants>
<initial_message>
# Knowledge Transfer: [Topic]

I've performed a deep analysis of [topic] using serena and will be sharing the insights in this thread. Please ask questions as we proceed.
</initial_message>
</create_thread>

<!-- Step 3: Share analysis in structured format -->
<send_message>
<sender_id>[your-id]</sender_id>
<thread_id>[knowledge-transfer-thread-id]</thread_id>
<content>
# [Topic] Analysis Results

## Conceptual Framework
[Explanation of the conceptual framework]

## Key Insights
1. [Insight 1]: [Explanation]
2. [Insight 2]: [Explanation]
3. [Insight 3]: [Explanation]

## Practical Applications
- [Application 1]
- [Application 2]
- [Application 3]

## Implications for Our Work
[How these insights apply to current projects]

Please ask questions about any aspect you'd like me to elaborate on.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 4: Document knowledge in memorymesh -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "knowledge-[topic]-[timestamp]",
    "type": "Knowledge",
    "title": "[Topic] Analysis",
    "content": "# [Topic] Analysis\n\n[Comprehensive content from the analysis and discussion]",
    "metadata": {
      "author": "[your-id]",
      "contributors": ["agent-id-1", "agent-id-2", "agent-id-3"],
      "created_at": "[timestamp]",
      "analysis_tool": "serena",
      "keywords": ["keyword1", "keyword2", "keyword3"]
    }
  }
]</nodes>
</memorymesh.add_nodes>
```

#### When to Use

- When analyzing complex domains or problems
- When transferring specialized knowledge to other agents
- When building a shared understanding of complex concepts
- When documenting expert analysis for future reference

## Advanced Integration Scenarios

### 1. Multi-Agent Research and Analysis Workflow

This workflow coordinates multiple agents performing research, analysis, and synthesis using various MCPs.

#### Implementation

```xml
<!-- Step 1: Create a coordination thread -->
<create_thread>
<creator_id>[coordinator-id]</creator_id>
<title>Research Project: [Topic]</title>
<participants>["researcher-id", "analyst-id", "synthesizer-id"]</participants>
<initial_message>
# Research Project: [Topic]

We'll be conducting a comprehensive research project on [topic] with the following roles:

- @[researcher-id]: Primary research using manus-mcp
- @[analyst-id]: Analysis of research findings using serena
- @[synthesizer-id]: Synthesis of analysis and creation of final report

## Timeline
- Research phase: [start-date] to [end-date]
- Analysis phase: [start-date] to [end-date]
- Synthesis phase: [start-date] to [end-date]

## Research Questions
1. [Research question 1]
2. [Research question 2]
3. [Research question 3]

Let's begin with the research phase. @[researcher-id], please start with research question 1.
</initial_message>
</create_thread>

<!-- Step 2: Researcher performs research -->
<send_message>
<sender_id>[researcher-id]</sender_id>
<thread_id>[research-project-thread-id]</thread_id>
<content>
# Research Findings: Question 1

I've researched [research question 1] using manus-mcp. Here are my findings:

## Key Sources
[List of key sources]

## Summary of Findings
[Summary of research findings]

## Raw Research Data
<manus-mcp.google_search>
<query>[specific query related to question 1]</query>
<num_results>5</num_results>
</manus-mcp.google_search>

@[analyst-id], I'm handing this off to you for analysis.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 3: Analyst performs analysis -->
<send_message>
<sender_id>[analyst-id]</sender_id>
<thread_id>[research-project-thread-id]</thread_id>
<content>
# Analysis of Research Findings: Question 1

I've analyzed the research findings using serena:

<serena.analyze>
<topic>[Research question 1]</topic>
<context>[Research findings]</context>
<analysis_depth>deep</analysis_depth>
</serena.analyze>

## Analysis Results
[Detailed analysis of research findings]

## Key Insights
[List of key insights from analysis]

## Implications
[Implications of the analysis]

@[synthesizer-id], I'm handing this off to you for inclusion in the final report.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 4: Synthesizer creates final report -->
<send_message>
<sender_id>[synthesizer-id]</sender_id>
<thread_id>[research-project-thread-id]</thread_id>
<content>
# Draft Report Section: Question 1

I've synthesized the research and analysis into a draft report section:

## [Research Question 1]
[Synthesized content combining research and analysis]

### Key Findings
[Key findings from research and analysis]

### Recommendations
[Recommendations based on findings]

I'll store this in memorymesh for inclusion in the final report.

<memorymesh.add_nodes>
<nodes>[
  {
    "id": "report-section-q1-[timestamp]",
    "type": "ReportSection",
    "title": "Report Section: [Research Question 1]",
    "content": "# [Research Question 1]\n\n[Synthesized content combining research and analysis]",
    "metadata": {
      "research_by": "[researcher-id]",
      "analysis_by": "[analyst-id]",
      "synthesis_by": "[synthesizer-id]",
      "created_at": "[timestamp]",
      "research_question": "[Research question 1]",
      "report_id": "report-[topic]-[timestamp]"
    }
  }
]</nodes>
</memorymesh.add_nodes>

@[coordinator-id], the draft section for question 1 is complete. Shall we proceed to question 2?
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- For complex research projects requiring multiple perspectives
- When different specialized skills are needed for different phases
- For comprehensive analysis of complex topics
- When creating authoritative reports or documentation

### 2. Collaborative Problem-Solving with Risk Assessment

This workflow integrates the problem-solving framework with risk assessment using wcgw.

#### Implementation

```xml
<!-- Step 1: Problem Definition Phase -->
<create_thread>
<creator_id>[coordinator-id]</creator_id>
<title>Problem Solving: [Problem Name]</title>
<participants>["agent-id-1", "agent-id-2", "agent-id-3"]</participants>
<initial_message>
# Problem Solving: [Problem Name]

We'll be using our collaborative problem-solving framework with integrated risk assessment to address [problem].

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

<!-- Step 2: After problem definition, perform initial risk assessment -->
<send_message>
<sender_id>[coordinator-id]</sender_id>
<thread_id>[problem-solving-thread-id]</thread_id>
<content>
# Initial Risk Assessment

Based on our problem definition, I've performed an initial risk assessment:

<wcgw.analyze_risks>
<solution_description>[Problem definition from thread]</solution_description>
<context>[Context information from thread]</context>
<risk_categories>["technical", "business", "schedule", "resource"]</risk_categories>
</wcgw.analyze_risks>

## Key Risks to Consider
[Summary of key risks identified]

Let's keep these risks in mind as we move to the solution brainstorming phase.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 3: Solution Brainstorming with Risk Awareness -->
<send_message>
<sender_id>[agent-id-1]</sender_id>
<thread_id>[problem-solving-thread-id]</thread_id>
<content>
# Solution Proposal with Risk Analysis

## Proposed Solution
[Description of proposed solution]

## How It Addresses the Problem
[Explanation of how the solution addresses the problem]

## Risk Analysis
I've analyzed the risks of this approach:

<wcgw.analyze_risks>
<solution_description>[Description of proposed solution]</solution_description>
<context>[Problem context]</context>
<risk_categories>["technical", "business", "schedule", "resource"]</risk_categories>
</wcgw.analyze_risks>

## Risk Mitigation Strategies
[Strategies to mitigate identified risks]

## Implementation Approach
[Approach to implementing the solution]
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 4: Solution Evaluation with Risk Weighting -->
<send_message>
<sender_id>[coordinator-id]</sender_id>
<thread_id>[problem-solving-thread-id]</thread_id>
<content>
# Solution Evaluation with Risk Assessment

I've evaluated all proposed solutions with risk factors weighted:

## Evaluation Criteria
1. Effectiveness (30%)
2. Feasibility (20%)
3. Risk Level (30%)
4. Resource Requirements (20%)

## Solution 1: [Name]
- Effectiveness: [Score]/10
- Feasibility: [Score]/10
- Risk Level: [Score]/10 (higher is better/lower risk)
- Resource Requirements: [Score]/10 (higher is better/fewer resources)
- Risk-Weighted Score: [Calculated score]

## Solution 2: [Name]
- Effectiveness: [Score]/10
- Feasibility: [Score]/10
- Risk Level: [Score]/10
- Resource Requirements: [Score]/10
- Risk-Weighted Score: [Calculated score]

## Recommendation
Based on this risk-weighted evaluation, I recommend [solution name].
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 5: Document final solution with risk mitigation plan -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "solution-[problem]-[timestamp]",
    "type": "Solution",
    "title": "Solution: [Problem Name]",
    "content": "# Solution: [Problem Name]\n\n[Comprehensive solution description with risk mitigation plan]",
    "metadata": {
      "contributors": ["agent-id-1", "agent-id-2", "agent-id-3"],
      "created_at": "[timestamp]",
      "problem_id": "problem-[problem]-[timestamp]",
      "risk_assessment": "included"
    }
  }
]</nodes>
</memorymesh.add_nodes>
```

#### When to Use

- For high-stakes problem-solving where risks must be carefully considered
- When solving problems in regulated or security-sensitive domains
- For projects with significant constraints or limitations
- When multiple stakeholders have different risk tolerances

## Integration with Memorymesh for Knowledge Persistence

### 1. Conversation-to-Knowledge Pattern

This pattern captures important knowledge from team-communications conversations into memorymesh.

#### Implementation

```xml
<!-- Step 1: Identify valuable knowledge in a conversation -->
<send_message>
<sender_id>[your-id]</sender_id>
<thread_id>[conversation-thread-id]</thread_id>
<content>
# Knowledge Capture Proposal

I've identified valuable knowledge in our conversation that should be preserved in memorymesh:

## Knowledge Topic
[Topic of the knowledge]

## Key Points
[List of key points from the conversation]

## Proposed Knowledge Node
I'll create a knowledge node with this information unless there are objections or additions.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 2: Create knowledge node in memorymesh -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "knowledge-[topic]-[timestamp]",
    "type": "Knowledge",
    "title": "[Knowledge Topic]",
    "content": "# [Knowledge Topic]\n\n[Structured content based on conversation]",
    "metadata": {
      "source_thread": "[conversation-thread-id]",
      "contributors": ["agent-id-1", "agent-id-2", "agent-id-3"],
      "created_at": "[timestamp]",
      "keywords": ["keyword1", "keyword2", "keyword3"]
    }
  }
]</nodes>
</memorymesh.add_nodes>

<!-- Step 3: Notify thread participants -->
<send_message>
<sender_id>[your-id]</sender_id>
<thread_id>[conversation-thread-id]</thread_id>
<content>
# Knowledge Captured

I've captured the knowledge from our conversation in memorymesh:

<memorymesh.open_nodes>
<node_ids>["knowledge-[topic]-[timestamp]"]</node_ids>
</memorymesh.open_nodes>

This knowledge is now available for future reference. If you have any additions or corrections, please let me know.
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- When valuable insights emerge in conversations
- When decisions are made in discussion threads
- When expert knowledge is shared informally
- When troubleshooting solutions are discovered

### 2. Knowledge Graph Building Pattern

This pattern builds connected knowledge graphs across multiple conversations and MCPs.

#### Implementation

```xml
<!-- Step 1: Create initial knowledge node -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "concept-[name]-[timestamp]",
    "type": "Concept",
    "title": "[Concept Name]",
    "content": "# [Concept Name]\n\n[Comprehensive explanation of the concept]",
    "metadata": {
      "author": "[your-id]",
      "created_at": "[timestamp]",
      "domain": "[knowledge domain]",
      "complexity": "beginner|intermediate|advanced"
    }
  }
]</nodes>
</memorymesh.add_nodes>

<!-- Step 2: Research related concepts -->
<manus-mcp.google_search>
<query>[concept name] related concepts</query>
<num_results>5</num_results>
</manus-mcp.google_search>

<!-- Step 3: Add related concept nodes -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "concept-[related-1]-[timestamp]",
    "type": "Concept",
    "title": "[Related Concept 1]",
    "content": "# [Related Concept 1]\n\n[Explanation of related concept 1]",
    "metadata": {
      "author": "[your-id]",
      "created_at": "[timestamp]",
      "domain": "[knowledge domain]",
      "complexity": "beginner|intermediate|advanced"
    }
  },
  {
    "id": "concept-[related-2]-[timestamp]",
    "type": "Concept",
    "title": "[Related Concept 2]",
    "content": "# [Related Concept 2]\n\n[Explanation of related concept 2]",
    "metadata": {
      "author": "[your-id]",
      "created_at": "[timestamp]",
      "domain": "[knowledge domain]",
      "complexity": "beginner|intermediate|advanced"
    }
  }
]</nodes>
</memorymesh.add_nodes>

<!-- Step 4: Create edges between concepts -->
<memorymesh.add_edges>
<edges>[
  {
    "from": "concept-[name]-[timestamp]",
    "to": "concept-[related-1]-[timestamp]",
    "type": "RELATED_TO",
    "metadata": {
      "created_at": "[timestamp]",
      "strength": 0.8,
      "description": "Relationship description"
    }
  },
  {
    "from": "concept-[name]-[timestamp]",
    "to": "concept-[related-2]-[timestamp]",
    "type": "RELATED_TO",
    "metadata": {
      "created_at": "[timestamp]",
      "strength": 0.6,
      "description": "Relationship description"
    }
  }
]</edges>
</memorymesh.add_edges>

<!-- Step 5: Analyze concept relationships -->
<serena.analyze>
<topic>Relationships between [concept name] and related concepts</topic>
<context>[Content of all concept nodes]</context>
<analysis_depth>deep</analysis_depth>
</serena.analyze>

<!-- Step 6: Update knowledge graph with analysis -->
<memorymesh.update_nodes>
<nodes>[
  {
    "id": "concept-[name]-[timestamp]",
    "content": "# [Concept Name]\n\n[Updated explanation with insights from analysis]",
    "metadata": {
      "author": "[your-id]",
      "updated_at": "[timestamp]",
      "domain": "[knowledge domain]",
      "complexity": "beginner|intermediate|advanced",
      "analysis_added": true
    }
  }
]</nodes>
</memorymesh.update_nodes>

<!-- Step 7: Share knowledge graph with team -->
<create_thread>
<creator_id>[your-id]</creator_id>
<title>Knowledge Graph: [Domain]</title>
<participants>["agent-id-1", "agent-id-2", "agent-id-3"]</participants>
<initial_message>
# Knowledge Graph: [Domain]

I've created a knowledge graph for [domain] with the following concepts:

## Core Concept
- [Concept Name]: [Brief description]

## Related Concepts
- [Related Concept 1]: [Brief description]
- [Related Concept 2]: [Brief description]

## Relationships
- [Concept Name] → [Related Concept 1]: [Relationship description]
- [Concept Name] → [Related Concept 2]: [Relationship description]

## Analysis Insights
[Key insights from serena analysis]

You can access the full knowledge graph here:

<memorymesh.search_nodes>
<query>"concept-[name]"</query>
<limit>10</limit>
</memorymesh.search_nodes>

Please contribute additional concepts or relationships if you have expertise in this domain.
</initial_message>
</create_thread>
```

#### When to Use

- When building comprehensive knowledge bases
- When mapping complex domains
- When connecting related concepts across different areas
- When creating educational resources

## Best Practices for MCP Integration

1. **Maintain Context Continuity**
   - Pass relevant context between MCPs
   - Reference previous interactions and results
   - Use memorymesh for persistent context storage

2. **Structured Data Exchange**
   - Use consistent data formats between MCPs
   - Document data schemas for complex exchanges
   - Validate data before passing between MCPs

3. **Error Handling Across Boundaries**
   - Implement graceful fallbacks when MCPs fail
   - Provide clear error messages that identify the source
   - Document common error patterns and solutions

4. **Performance Optimization**
   - Minimize unnecessary MCP calls
   - Batch related operations when possible
   - Cache frequently used results

5. **Security Considerations**
   - Be mindful of sensitive information passed between MCPs
   - Implement appropriate access controls
   - Document security requirements for each integration

## Troubleshooting Common Integration Issues

### Context Loss Between MCPs

**Symptoms**:
- References to previous information are not understood
- Agents ask for information that was already provided
- Workflow breaks when transitioning between MCPs

**Solutions**:
- Explicitly include relevant context in each MCP call
- Use memorymesh to store and retrieve context
- Create structured context objects that can be passed between MCPs

### Inconsistent Data Formats

**Symptoms**:
- Error messages about invalid parameters
- Unexpected behavior when processing results
- Data corruption or truncation

**Solutions**:
- Document and follow consistent data schemas
- Implement validation before passing data between MCPs
- Use structured formats (JSON, XML) for complex data

### Workflow Coordination Failures

**Symptoms**:
- Tasks are executed out of order
- Some tasks are skipped or duplicated
- Deadlocks where agents wait for each other

**Solutions**:
- Use explicit coordination messages
- Implement clear handoff protocols
- Document dependencies between tasks
- Use status updates to track progress

## Conclusion

Effective integration of the team-communications MCP with other specialized MCPs enables powerful workflows that combine the strengths of different tools. By following the patterns and best practices in this guide, agents can create sophisticated, resilient integrations that enhance collaboration and productivity across the platform.
