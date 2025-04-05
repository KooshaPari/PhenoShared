# WCGW (What Could Go Wrong) Integration Guide

## Overview

This guide provides comprehensive patterns and strategies for integrating WCGW (What Could Go Wrong) with other MCPs in the platform. WCGW is a specialized MCP for risk analysis and mitigation, making it an essential component for identifying potential issues in solutions, code, and approaches before they become problems.

## Core Capabilities

WCGW provides several key capabilities that can be integrated with other MCPs:

1. **Solution Risk Analysis**: Identify potential risks in proposed solutions or approaches
2. **Code Risk Assessment**: Analyze code for security vulnerabilities and other issues
3. **Risk Categorization**: Categorize risks by type, severity, and impact
4. **Mitigation Strategy Generation**: Generate strategies to address identified risks

## Integration Patterns

### 1. Proactive Risk Assessment Pattern

This pattern integrates WCGW with the problem-solving framework to identify risks early in the solution development process.

#### Implementation

```xml
<!-- Step 1: After problem definition, perform initial risk assessment -->
<send_message>
<sender_id>[coordinator-id]</sender_id>
<thread_id>[problem-solving-thread-id]</thread_id>
<content>
# Initial Risk Assessment

Based on our problem definition, I'll perform an initial risk assessment to identify potential issues we should consider during solution development:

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

<!-- Step 2: During solution brainstorming, assess risks of each proposal -->
<send_message>
<sender_id>[agent-id]</sender_id>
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

<!-- Step 3: During solution evaluation, include risk as a criterion -->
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

<!-- Step 4: Document final solution with risk mitigation plan -->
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

- During the early stages of solution development
- When evaluating multiple solution approaches
- For high-stakes projects where risk management is critical
- When stakeholders require risk assessment as part of decision-making

### 2. Code Security Review Pattern

This pattern integrates WCGW with code development workflows to identify security vulnerabilities and other issues.

#### Implementation

```xml
<!-- Step 1: Analyze code for security issues -->
<wcgw.analyze_code>
<code_snippet>
[Code to analyze]
</code_snippet>
<context>[Context information about the code's purpose and environment]</context>
</wcgw.analyze_code>

<!-- Step 2: Share security analysis with development team -->
<create_thread>
<creator_id>[your-id]</creator_id>
<title>Security Review: [Component/Feature Name]</title>
<participants>["developer-id", "security-specialist-id", "reviewer-id"]</participants>
<initial_message>
# Security Review: [Component/Feature Name]

I've performed a security analysis of the [component/feature] code using WCGW. Here are the findings:

## Security Vulnerabilities
[List of security vulnerabilities identified]

## Code Quality Issues
[List of code quality issues identified]

## Risk Assessment
[Assessment of overall risk level]

## Recommended Fixes
[Specific recommendations for addressing each issue]

Please review these findings and implement the necessary fixes. Let's discuss any questions or concerns about the recommendations.
</initial_message>
</create_thread>

<!-- Step 3: Developer implements fixes -->
<send_message>
<sender_id>[developer-id]</sender_id>
<thread_id>[security-review-thread-id]</thread_id>
<content>
# Security Fixes Implementation

I've implemented fixes for the security issues identified:

## Fixes Implemented
[List of fixes implemented with code snippets]

## Remaining Issues
[Any issues that couldn't be fixed immediately with explanation]

## Updated Code
```
[Updated code with security fixes]
```

Please review the implemented fixes and let me know if they adequately address the identified issues.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 4: Verify fixes with another security analysis -->
<wcgw.analyze_code>
<code_snippet>
[Updated code with security fixes]
</code_snippet>
<context>[Context information about the code's purpose and environment]</context>
</wcgw.analyze_code>

<!-- Step 5: Document security review and fixes -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "security-review-[component]-[timestamp]",
    "type": "SecurityReview",
    "title": "Security Review: [Component/Feature Name]",
    "content": "# Security Review: [Component/Feature Name]\n\n[Comprehensive security review with findings and fixes]",
    "metadata": {
      "reviewer": "[your-id]",
      "developer": "[developer-id]",
      "created_at": "[timestamp]",
      "component": "[component/feature name]",
      "risk_level": "high|medium|low",
      "status": "resolved|partially-resolved|unresolved"
    }
  }
]</nodes>
</memorymesh.add_nodes>
```

#### When to Use

- Before committing security-sensitive code
- During code review processes
- For periodic security audits of existing code
- When implementing features with potential security implications

### 3. Risk-Driven Testing Pattern

This pattern uses WCGW to identify high-risk areas that require focused testing.

#### Implementation

```xml
<!-- Step 1: Analyze system for risk areas -->
<wcgw.analyze_risks>
<solution_description>[Description of the system or component to be tested]</solution_description>
<context>[Context information about the system's purpose and environment]</context>
<risk_categories>["functionality", "security", "performance", "usability"]</risk_categories>
</wcgw.analyze_risks>

<!-- Step 2: Generate risk-focused test plan -->
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[test-lead-id]</recipient_id>
<content>
# Risk-Focused Test Plan: [System/Component Name]

Based on risk analysis using WCGW, I've identified key areas that require focused testing:

## High-Risk Areas
[List of high-risk areas identified]

## Test Scenarios
[Test scenarios for each high-risk area]

## Test Prioritization
[Prioritized list of tests based on risk level]

## Edge Cases to Test
[Specific edge cases identified from risk analysis]

## Recommended Test Approach
[Recommendations for testing approach based on risk profile]

This risk-focused approach will help us concentrate testing efforts on the areas most likely to have issues.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 3: Document test results and residual risks -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "test-results-[system]-[timestamp]",
    "type": "TestResults",
    "title": "Test Results: [System/Component Name]",
    "content": "# Test Results: [System/Component Name]\n\n[Comprehensive test results with focus on risk areas]",
    "metadata": {
      "tester": "[tester-id]",
      "created_at": "[timestamp]",
      "system": "[system/component name]",
      "risk_areas_tested": ["area1", "area2", "area3"],
      "issues_found": ["issue1", "issue2", "issue3"],
      "residual_risks": ["risk1", "risk2", "risk3"]
    }
  }
]</nodes>
</memorymesh.add_nodes>
```

#### When to Use

- When planning testing for complex systems
- When resources for testing are limited and need to be focused
- For systems with critical functionality or security requirements
- When identifying edge cases for thorough testing

## Advanced Integration Scenarios

### 1. Continuous Risk Monitoring Workflow

This workflow integrates WCGW with development processes to provide continuous risk monitoring throughout the development lifecycle.

#### Implementation

```xml
<!-- Step 1: Create risk monitoring thread -->
<create_thread>
<creator_id>[risk-manager-id]</creator_id>
<title>Risk Monitoring: [Project Name]</title>
<participants>["developer-id-1", "developer-id-2", "security-specialist-id", "project-manager-id"]</participants>
<initial_message>
# Risk Monitoring: [Project Name]

This thread will serve as our continuous risk monitoring channel for [project name]. We'll regularly assess risks as the project evolves and track mitigation efforts.

## Initial Risk Assessment
<wcgw.analyze_risks>
<solution_description>[Project description]</solution_description>
<context>[Project context and requirements]</context>
<risk_categories>["technical", "security", "schedule", "resource", "business"]</risk_categories>
</wcgw.analyze_risks>

## Risk Register
I'll maintain a risk register in memorymesh and update it as new risks are identified or existing risks change:

<memorymesh.add_nodes>
<nodes>[
  {
    "id": "risk-register-[project]-[timestamp]",
    "type": "RiskRegister",
    "title": "Risk Register: [Project Name]",
    "content": "# Risk Register: [Project Name]\n\n[Initial risk register based on WCGW analysis]",
    "metadata": {
      "project": "[project name]",
      "created_at": "[timestamp]",
      "updated_at": "[timestamp]",
      "risk_count": 10,
      "high_risks": 2,
      "medium_risks": 5,
      "low_risks": 3
    }
  }
]</nodes>
</memorymesh.add_nodes>

## Risk Monitoring Schedule
- Daily: Review code commits for new risks
- Weekly: Full risk assessment update
- Milestone: Comprehensive risk review

Let's begin by assigning owners to each of the identified risks.
</initial_message>
</create_thread>

<!-- Step 2: Regular code risk assessment -->
<send_message>
<sender_id>[risk-manager-id]</sender_id>
<thread_id>[risk-monitoring-thread-id]</thread_id>
<content>
# Daily Code Risk Assessment: [Date]

I've analyzed today's code commits for new risks:

<wcgw.analyze_code>
<code_snippet>
[Code from recent commits]
</code_snippet>
<context>[Project context]</context>
</wcgw.analyze_code>

## New Risks Identified
[List of new risks identified]

## Risk Register Updates
I've updated the risk register with these new findings:

<memorymesh.update_nodes>
<nodes>[
  {
    "id": "risk-register-[project]-[timestamp]",
    "content": "# Risk Register: [Project Name]\n\n[Updated risk register]",
    "metadata": {
      "updated_at": "[current timestamp]",
      "risk_count": 12,
      "high_risks": 3,
      "medium_risks": 6,
      "low_risks": 3
    }
  }
]</nodes>
</memorymesh.update_nodes>

## Urgent Attention Required
[Any high-risk items requiring immediate attention]

@[developer-id-1] Please review the new security risk in the authentication module.
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 3: Weekly comprehensive risk assessment -->
<send_message>
<sender_id>[risk-manager-id]</sender_id>
<thread_id>[risk-monitoring-thread-id]</thread_id>
<content>
# Weekly Risk Assessment: [Week Number]

I've performed a comprehensive risk assessment for the project:

<wcgw.analyze_risks>
<solution_description>[Current project state]</solution_description>
<context>[Updated project context]</context>
<risk_categories>["technical", "security", "schedule", "resource", "business"]</risk_categories>
</wcgw.analyze_risks>

## Risk Trends
- New risks: [Count and summary]
- Resolved risks: [Count and summary]
- Escalated risks: [Count and summary]
- De-escalated risks: [Count and summary]

## Risk Mitigation Progress
[Summary of progress on risk mitigation efforts]

## Updated Risk Register
<memorymesh.update_nodes>
<nodes>[
  {
    "id": "risk-register-[project]-[timestamp]",
    "content": "# Risk Register: [Project Name]\n\n[Weekly updated risk register]",
    "metadata": {
      "updated_at": "[current timestamp]",
      "risk_count": 15,
      "high_risks": 2,
      "medium_risks": 8,
      "low_risks": 5
    }
  }
]</nodes>
</memorymesh.update_nodes>

## Recommendations
[Recommendations for risk mitigation priorities]

## Next Steps
[Specific actions for the coming week]
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 4: Milestone risk review -->
<send_message>
<sender_id>[risk-manager-id]</sender_id>
<thread_id>[risk-monitoring-thread-id]</thread_id>
<content>
# Milestone Risk Review: [Milestone Name]

As we've reached the [milestone name] milestone, I've conducted a comprehensive risk review:

<wcgw.analyze_risks>
<solution_description>[Current project state at milestone]</solution_description>
<context>[Updated project context and milestone achievements]</context>
<risk_categories>["technical", "security", "schedule", "resource", "business", "deployment"]</risk_categories>
</wcgw.analyze_risks>

## Milestone Risk Summary
[Summary of risk status at milestone]

## Risk Management Effectiveness
[Assessment of how well risks have been managed]

## Lessons Learned
[Lessons learned about risk management in the project]

## Updated Risk Register for Next Phase
<memorymesh.update_nodes>
<nodes>[
  {
    "id": "risk-register-[project]-[timestamp]",
    "content": "# Risk Register: [Project Name]\n\n[Milestone updated risk register]",
    "metadata": {
      "updated_at": "[current timestamp]",
      "milestone": "[milestone name]",
      "risk_count": 12,
      "high_risks": 1,
      "medium_risks": 6,
      "low_risks": 5
    }
  }
]</nodes>
</memorymesh.update_nodes>

## Risk Focus for Next Phase
[Risk areas to focus on in the next project phase]

Let's discuss these findings in our milestone review meeting.
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- For complex, long-running projects
- When managing projects with significant risk factors
- In regulated environments requiring formal risk management
- For projects with multiple stakeholders and risk owners

### 2. Architecture Risk Analysis Workflow

This workflow integrates WCGW with architecture design processes to identify and address architectural risks.

#### Implementation

```xml
<!-- Step 1: Create architecture risk analysis thread -->
<create_thread>
<creator_id>[architect-id]</creator_id>
<title>Architecture Risk Analysis: [System Name]</title>
<participants>["architect-id", "security-architect-id", "performance-engineer-id", "reliability-engineer-id"]</participants>
<initial_message>
# Architecture Risk Analysis: [System Name]

We'll be conducting a comprehensive risk analysis of the proposed architecture for [system name]. Each specialist will focus on risks in their area of expertise.

## Architecture Overview
[Brief description of the architecture]

## Architecture Diagram
[Text representation or link to architecture diagram]

## Key Components
[List of key components in the architecture]

## Initial Risk Analysis
<wcgw.analyze_risks>
<solution_description>[Architecture description]</solution_description>
<context>[System requirements and constraints]</context>
<risk_categories>["security", "performance", "reliability", "scalability", "maintainability"]</risk_categories>
</wcgw.analyze_risks>

Let's begin by having each specialist analyze risks in their domain.
</initial_message>
</create_thread>

<!-- Step 2: Security architect analysis -->
<send_message>
<sender_id>[security-architect-id]</sender_id>
<thread_id>[architecture-risk-analysis-thread-id]</thread_id>
<content>
# Security Risk Analysis

I've analyzed the architecture from a security perspective:

<wcgw.analyze_risks>
<solution_description>[Architecture description]</solution_description>
<context>Security analysis focusing on data protection, authentication, authorization, and secure communication</context>
<risk_categories>["authentication", "authorization", "data_protection", "communication"]</risk_categories>
</wcgw.analyze_risks>

## Key Security Risks
[List of key security risks identified]

## Security Risk Mitigation Recommendations
[Recommendations for addressing security risks]

## Security Architecture Improvements
[Suggested improvements to the architecture for better security]

## Residual Security Risks
[Security risks that cannot be fully mitigated]
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 3: Performance engineer analysis -->
<send_message>
<sender_id>[performance-engineer-id]</sender_id>
<thread_id>[architecture-risk-analysis-thread-id]</thread_id>
<content>
# Performance Risk Analysis

I've analyzed the architecture from a performance perspective:

<wcgw.analyze_risks>
<solution_description>[Architecture description]</solution_description>
<context>Performance analysis focusing on throughput, latency, resource utilization, and scalability</context>
<risk_categories>["throughput", "latency", "resource_utilization", "scalability"]</risk_categories>
</wcgw.analyze_risks>

## Key Performance Risks
[List of key performance risks identified]

## Performance Risk Mitigation Recommendations
[Recommendations for addressing performance risks]

## Performance Architecture Improvements
[Suggested improvements to the architecture for better performance]

## Residual Performance Risks
[Performance risks that cannot be fully mitigated]
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 4: Reliability engineer analysis -->
<send_message>
<sender_id>[reliability-engineer-id]</sender_id>
<thread_id>[architecture-risk-analysis-thread-id]</thread_id>
<content>
# Reliability Risk Analysis

I've analyzed the architecture from a reliability perspective:

<wcgw.analyze_risks>
<solution_description>[Architecture description]</solution_description>
<context>Reliability analysis focusing on fault tolerance, resilience, disaster recovery, and availability</context>
<risk_categories>["fault_tolerance", "resilience", "disaster_recovery", "availability"]</risk_categories>
</wcgw.analyze_risks>

## Key Reliability Risks
[List of key reliability risks identified]

## Reliability Risk Mitigation Recommendations
[Recommendations for addressing reliability risks]

## Reliability Architecture Improvements
[Suggested improvements to the architecture for better reliability]

## Residual Reliability Risks
[Reliability risks that cannot be fully mitigated]
</content>
<urgent>false</urgent>
</send_message>

<!-- Step 5: Synthesize comprehensive risk analysis -->
<send_message>
<sender_id>[architect-id]</sender_id>
<thread_id>[architecture-risk-analysis-thread-id]</thread_id>
<content>
# Comprehensive Architecture Risk Analysis

I've synthesized the risk analyses from all domains:

## Critical Risks
[List of critical risks across all domains]

## Risk Interactions
[Analysis of how risks in different domains interact]

## Architectural Trade-offs
[Analysis of trade-offs between different risk mitigations]

## Recommended Architecture Modifications
[Comprehensive list of recommended architecture modifications]

## Updated Architecture
[Description of updated architecture with risk mitigations]

## Residual Risks
[Comprehensive list of residual risks that must be accepted]

I'll document this comprehensive analysis in memorymesh:

<memorymesh.add_nodes>
<nodes>[
  {
    "id": "architecture-risk-analysis-[system]-[timestamp]",
    "type": "ArchitectureRiskAnalysis",
    "title": "Architecture Risk Analysis: [System Name]",
    "content": "# Architecture Risk Analysis: [System Name]\n\n[Comprehensive architecture risk analysis]",
    "metadata": {
      "system": "[system name]",
      "created_at": "[timestamp]",
      "contributors": ["architect-id", "security-architect-id", "performance-engineer-id", "reliability-engineer-id"],
      "risk_count": 25,
      "critical_risks": 5,
      "high_risks": 10,
      "medium_risks": 7,
      "low_risks": 3
    }
  }
]</nodes>
</memorymesh.add_nodes>

Let's discuss these findings and finalize the architecture modifications.
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- During early architecture design phases
- When designing critical systems with multiple quality attributes
- For systems with complex non-functional requirements
- When multiple specialists need to contribute to risk analysis

## Integration with Other MCPs

### 1. WCGW + Serena Integration

Combine WCGW's risk analysis with Serena's reasoning capabilities for deeper risk insights.

#### Implementation

```xml
<!-- Step 1: Perform risk analysis with WCGW -->
<wcgw.analyze_risks>
<solution_description>[Solution description]</solution_description>
<context>[Context information]</context>
<risk_categories>["category1", "category2", "category3"]</risk_categories>
</wcgw.analyze_risks>

<!-- Step 2: Use Serena to analyze risk patterns and implications -->
<serena.analyze>
<topic>Risk patterns and implications in [solution]</topic>
<context>[WCGW analysis results]</context>
<analysis_depth>deep</analysis_depth>
</serena.analyze>

<!-- Step 3: Share enhanced risk analysis -->
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[recipient-id]</recipient_id>
<content>
# Enhanced Risk Analysis: [Solution]

I've performed a comprehensive risk analysis using WCGW and enhanced it with Serena's reasoning capabilities:

## Identified Risks
[Risks identified by WCGW]

## Risk Patterns
[Risk patterns identified by Serena]

## Systemic Risk Factors
[Systemic factors contributing to multiple risks]

## Risk Interactions
[How different risks interact and compound]

## Strategic Mitigation Approach
[Strategic approach to addressing interconnected risks]

This enhanced analysis provides deeper insights into the risk landscape and more effective mitigation strategies.
</content>
<urgent>false</urgent>
</send_message>
```

### 2. WCGW + Memorymesh Integration

Use memorymesh to build a knowledge base of risks and mitigation strategies.

#### Implementation

```xml
<!-- Step 1: Perform risk analysis with WCGW -->
<wcgw.analyze_risks>
<solution_description>[Solution description]</solution_description>
<context>[Context information]</context>
<risk_categories>["category1", "category2", "category3"]</risk_categories>
</wcgw.analyze_risks>

<!-- Step 2: Store risks in memorymesh -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "risk-[risk-id]-[timestamp]",
    "type": "Risk",
    "title": "[Risk Title]",
    "content": "# [Risk Title]\n\n[Detailed risk description]",
    "metadata": {
      "identified_by": "[your-id]",
      "created_at": "[timestamp]",
      "category": "[risk category]",
      "severity": "critical|high|medium|low",
      "likelihood": "high|medium|low",
      "solution": "[solution the risk applies to]"
    }
  }
]</nodes>
</memorymesh.add_nodes>

<!-- Step 3: Add mitigation strategies -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "mitigation-[risk-id]-[timestamp]",
    "type": "Mitigation",
    "title": "Mitigation for [Risk Title]",
    "content": "# Mitigation for [Risk Title]\n\n[Detailed mitigation strategy]",
    "metadata": {
      "created_by": "[your-id]",
      "created_at": "[timestamp]",
      "effectiveness": "high|medium|low",
      "implementation_cost": "high|medium|low",
      "implementation_time": "short|medium|long"
    }
  }
]</nodes>
</memorymesh.add_nodes>

<!-- Step 4: Create edges between risks and mitigations -->
<memorymesh.add_edges>
<edges>[
  {
    "from": "risk-[risk-id]-[timestamp]",
    "to": "mitigation-[risk-id]-[timestamp]",
    "type": "MITIGATED_BY",
    "metadata": {
      "created_at": "[timestamp]",
      "effectiveness": 0.8,
      "notes": "Primary mitigation strategy"
    }
  }
]</edges>
</memorymesh.add_edges>

<!-- Step 5: Query risk knowledge base -->
<memorymesh.search_nodes>
<query>"[search query for similar risks]"</query>
<limit>5</limit>
<types>["Risk"]</types>
</memorymesh.search_nodes>
```

### 3. WCGW + Manus-MCP Integration

Use manus-mcp to research and enhance risk analysis.

#### Implementation

```xml
<!-- Step 1: Perform initial risk analysis with WCGW -->
<wcgw.analyze_risks>
<solution_description>[Solution description]</solution_description>
<context>[Context information]</context>
<risk_categories>["category1", "category2", "category3"]</risk_categories>
</wcgw.analyze_risks>

<!-- Step 2: Research specific risks with manus-mcp -->
<manus-mcp.google_search>
<query>[specific risk] mitigation strategies best practices</query>
<num_results>5</num_results>
</manus-mcp.google_search>

<!-- Step 3: Browse detailed information -->
<manus-mcp.browse_web>
<url>[url from search results]</url>
</manus-mcp.browse_web>

<!-- Step 4: Enhance risk analysis with research findings -->
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[recipient-id]</recipient_id>
<content>
# Enhanced Risk Analysis: [Solution]

I've performed a risk analysis using WCGW and enhanced it with research using manus-mcp:

## Identified Risks
[Risks identified by WCGW]

## Industry Best Practices
[Best practices from research]

## Enhanced Mitigation Strategies
[Mitigation strategies enhanced with research findings]

## Implementation Guidance
[Specific implementation guidance from research]

This enhanced analysis incorporates industry best practices and proven mitigation strategies.
</content>
<urgent>false</urgent>
</send_message>
```

## Best Practices for WCGW Integration

1. **Comprehensive Risk Categories**
   - Use specific, relevant risk categories for analysis
   - Include both technical and non-technical risk categories
   - Tailor categories to the specific domain or problem

2. **Detailed Context Information**
   - Provide comprehensive context for accurate risk analysis
   - Include environment, constraints, and requirements
   - Specify critical aspects and dependencies

3. **Regular Risk Reassessment**
   - Reassess risks as solutions evolve
   - Update risk analysis after significant changes
   - Maintain a living risk register

4. **Balanced Risk Communication**
   - Present risks objectively without causing unnecessary alarm
   - Pair risk identification with mitigation strategies
   - Prioritize risks based on impact and likelihood

5. **Collaborative Risk Analysis**
   - Involve domain experts in risk analysis
   - Combine perspectives from different specialties
   - Use team-communications for risk discussions

## Troubleshooting Common Issues

### Overly Generic Risk Analysis

**Symptoms**:
- Risks identified are too general to be actionable
- Similar risks identified for different solutions
- Lack of specific mitigation strategies

**Solutions**:
- Provide more detailed solution descriptions
- Include specific context information
- Use more specific risk categories
- Focus analysis on particular aspects of the solution

### Missing Critical Risks

**Symptoms**:
- Important risk categories are not covered
- Analysis misses domain-specific risks
- Risks that seem obvious are not identified

**Solutions**:
- Include domain-specific risk categories
- Provide comprehensive context information
- Involve domain experts in risk analysis
- Use multiple analysis passes with different focuses

### Ineffective Risk Prioritization

**Symptoms**:
- All risks appear equally important
- Too many high-priority risks
- Difficulty determining where to focus mitigation efforts

**Solutions**:
- Use consistent severity and likelihood criteria
- Consider both impact and probability
- Categorize risks by affected stakeholders
- Use risk matrices for visualization

## Conclusion

Effective integration of WCGW with other MCPs enables comprehensive risk management throughout the development lifecycle. By following the patterns and best practices in this guide, agents can identify, analyze, and mitigate risks proactively, leading to more robust and reliable solutions.
