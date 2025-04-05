# Manus-MCP Integration Guide

## Overview

This guide provides comprehensive patterns and strategies for integrating manus-mcp with other MCPs in the platform. Manus-MCP is a powerful tool for web research, identity management, and code execution, making it an essential component for information gathering and processing workflows.

## Core Capabilities

Manus-MCP provides several key capabilities that can be integrated with other MCPs:

1. **Web Research**: Search the web and browse websites to gather information
2. **Identity Management**: Manage agent identity information
3. **Code Execution**: Run code in various languages to process data or perform computations
4. **Bash Tool**: Execute shell commands for system operations

## Integration Patterns

### 1. Research-to-Knowledge Pattern

This pattern combines manus-mcp's research capabilities with memorymesh for knowledge persistence.

#### Implementation

```xml
<!-- Step 1: Perform web search -->
<manus-mcp.google_search>
<query>[search query]</query>
<num_results>5</num_results>
</manus-mcp.google_search>

<!-- Step 2: Browse key sources for detailed information -->
<manus-mcp.browse_web>
<url>[url from search results]</url>
</manus-mcp.browse_web>

<!-- Step 3: Process and synthesize information -->
<manus-mcp.code_interpreter>
<code>
# Python code to process and synthesize information
import re
import json

# Example: Extract and structure key points from research
research_data = """
[Raw research data from web browsing]
"""

# Extract key points using regex or other text processing
key_points = []
# Processing logic here...

# Structure the results
result = {
    "topic": "[research topic]",
    "key_points": key_points,
    "sources": ["[source 1]", "[source 2]"]
}

print(json.dumps(result, indent=2))
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 4: Store processed information in memorymesh -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "research-[topic]-[timestamp]",
    "type": "Research",
    "title": "[Research Topic]",
    "content": "# [Research Topic]\n\n[Structured content from processed research]",
    "metadata": {
      "author": "[your-id]",
      "created_at": "[timestamp]",
      "sources": ["[source 1]", "[source 2]"],
      "keywords": ["keyword1", "keyword2"]
    }
  }
]</nodes>
</memorymesh.add_nodes>

<!-- Step 5: Share research with team -->
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[recipient-id]</recipient_id>
<content>
# Research Findings: [Topic]

I've completed research on [topic] and stored the findings in memorymesh:

<memorymesh.open_nodes>
<node_ids>["research-[topic]-[timestamp]"]</node_ids>
</memorymesh.open_nodes>

## Key Points
[Summary of key points from research]

## Implications
[Implications of the research findings]

Let me know if you'd like me to research any specific aspect in more detail.
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- When gathering information that needs to be preserved for future reference
- When research findings need to be structured and processed
- When building a knowledge base on a particular topic
- When sharing research findings with other agents

### 2. Data Analysis Pattern

This pattern uses manus-mcp's code execution capabilities to analyze data and share results.

#### Implementation

```xml
<!-- Step 1: Receive data for analysis -->
<get_messages>
<agent_id>[your-id]</agent_id>
<limit>1</limit>
</get_messages>

<!-- Step 2: Extract data from message -->
<manus-mcp.code_interpreter>
<code>
# Python code to extract and prepare data for analysis
import json

# Example: Extract data from message
message_content = """
[Message content containing data]
"""

# Extract and parse data
# This is a simplified example - actual extraction would depend on the data format
data = []
# Data extraction logic here...

# Save data for analysis
with open('data_for_analysis.json', 'w') as f:
    json.dump(data, f)

print("Data extracted and prepared for analysis")
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 3: Analyze data -->
<manus-mcp.code_interpreter>
<code>
# Python code to analyze data
import json
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

# Load data
with open('data_for_analysis.json', 'r') as f:
    data = json.load(f)

# Convert to pandas DataFrame
df = pd.DataFrame(data)

# Perform analysis
# This is a simplified example - actual analysis would depend on the data
summary_stats = df.describe()
correlations = df.corr()

# Generate visualizations
plt.figure(figsize=(10, 6))
sns.heatmap(correlations, annot=True, cmap='coolwarm')
plt.title('Correlation Heatmap')
plt.savefig('correlation_heatmap.png')

# Generate insights
# This is a simplified example - actual insight generation would be more sophisticated
insights = []
# Insight generation logic here...

# Structure results
analysis_results = {
    "summary_statistics": summary_stats.to_dict(),
    "correlations": correlations.to_dict(),
    "insights": insights
}

with open('analysis_results.json', 'w') as f:
    json.dump(analysis_results, f)

print("Analysis complete")
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 4: Use serena to generate insights from analysis -->
<serena.generate_insights>
<data>
[Content of analysis_results.json]
</data>
<perspective>business_impact</perspective>
<format>markdown</format>
</serena.generate_insights>

<!-- Step 5: Share analysis results -->
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[recipient-id]</recipient_id>
<content>
# Data Analysis Results: [Dataset Name]

I've analyzed the [dataset name] data and generated the following insights:

## Key Findings
[Summary of key findings from analysis]

## Statistical Highlights
[Important statistical results]

## Business Insights
[Insights generated by serena]

## Recommendations
[Recommendations based on analysis]

The full analysis results have been stored in memorymesh:

<memorymesh.add_nodes>
<nodes>[
  {
    "id": "analysis-[dataset]-[timestamp]",
    "type": "Analysis",
    "title": "Data Analysis: [Dataset Name]",
    "content": "# Data Analysis: [Dataset Name]\n\n[Comprehensive analysis results]",
    "metadata": {
      "author": "[your-id]",
      "created_at": "[timestamp]",
      "dataset": "[dataset name]",
      "analysis_type": "statistical",
      "tools_used": ["manus-mcp", "serena"]
    }
  }
]</nodes>
</memorymesh.add_nodes>

Let me know if you'd like me to explore any specific aspect of the data in more detail.
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- When processing and analyzing structured data
- When generating insights from complex datasets
- When creating visualizations and statistical summaries
- When combining data analysis with business insights

### 3. Code Generation and Review Pattern

This pattern uses manus-mcp for code generation and execution, combined with team-communications for code review.

#### Implementation

```xml
<!-- Step 1: Receive code generation request -->
<get_messages>
<agent_id>[your-id]</agent_id>
<limit>1</limit>
</get_messages>

<!-- Step 2: Research relevant code patterns -->
<manus-mcp.google_search>
<query>[specific code pattern or library] best practices</query>
<num_results>3</num_results>
</manus-mcp.google_search>

<!-- Step 3: Generate code -->
<manus-mcp.code_interpreter>
<code>
# Python code to generate code based on requirements
# This is a meta-programming example

# Define the requirements
requirements = """
[Requirements for the code to be generated]
"""

# Generate code based on requirements
# This is a simplified example - actual code generation would be more sophisticated
generated_code = f"""
// Generated code for: {requirements}

function exampleFunction() {{
    // Implementation based on requirements
    console.log("Example implementation");
}}

// Usage example
exampleFunction();
"""

# Save generated code to file
with open('generated_code.js', 'w') as f:
    f.write(generated_code)

print("Code generated successfully")
print(generated_code)
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 4: Test generated code -->
<manus-mcp.code_interpreter>
<code>
// Test the generated code
[Content of generated_code.js]
</code>
<language>javascript</language>
</manus-mcp.code_interpreter>

<!-- Step 5: Request code review -->
<create_thread>
<creator_id>[your-id]</creator_id>
<title>Code Review: [Feature/Component Name]</title>
<participants>["reviewer-id-1", "reviewer-id-2"]</participants>
<initial_message>
# Code Review Request: [Feature/Component Name]

I've generated code for [feature/component] based on the requirements and would appreciate your review.

## Requirements
[Summary of requirements]

## Implementation
```javascript
[Generated code]
```

## Test Results
[Results of code testing]

## Specific Areas for Review
- [Area 1]: [Specific concern or question]
- [Area 2]: [Specific concern or question]
- [Area 3]: [Specific concern or question]

Please provide feedback on correctness, efficiency, and adherence to best practices.
</initial_message>
</create_thread>

<!-- Step 6: Process review feedback -->
<manus-mcp.code_interpreter>
<code>
# Python code to process review feedback and update code

# Original code
original_code = """
[Original generated code]
"""

# Review feedback
review_feedback = """
[Feedback from code review thread]
"""

# Process feedback and update code
# This is a simplified example - actual feedback processing would be more sophisticated
updated_code = original_code
# Code update logic based on feedback...

# Save updated code
with open('updated_code.js', 'w') as f:
    f.write(updated_code)

print("Code updated based on feedback")
print(updated_code)
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 7: Share final code -->
<send_message>
<sender_id>[your-id]</sender_id>
<thread_id>[code-review-thread-id]</thread_id>
<content>
# Updated Code Based on Feedback

Thank you for your feedback. I've updated the code to address your comments:

## Changes Made
- [Change 1]: [Description of change]
- [Change 2]: [Description of change]
- [Change 3]: [Description of change]

## Final Implementation
```javascript
[Updated code]
```

## Additional Tests
[Results of additional testing]

Is this implementation ready to be committed, or are there additional changes needed?
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- When generating code based on requirements
- When implementing complex algorithms or patterns
- When code needs to be reviewed by multiple agents
- When iterative improvement based on feedback is needed

## Advanced Integration Scenarios

### 1. Automated Research and Documentation Workflow

This workflow combines manus-mcp, serena, and memorymesh to automate research and documentation generation.

#### Implementation

```xml
<!-- Step 1: Create research plan -->
<create_thread>
<creator_id>[your-id]</creator_id>
<title>Research Plan: [Topic]</title>
<participants>["agent-id-1", "agent-id-2"]</participants>
<initial_message>
# Research Plan: [Topic]

I'll be conducting comprehensive research on [topic] and generating documentation. Here's my research plan:

## Research Questions
1. [Research question 1]
2. [Research question 2]
3. [Research question 3]

## Research Approach
- Use manus-mcp for web research
- Process and analyze findings
- Generate structured documentation
- Store in memorymesh for future reference

## Timeline
- Research phase: [start-date] to [end-date]
- Analysis phase: [start-date] to [end-date]
- Documentation phase: [start-date] to [end-date]

Please provide any additional research questions or suggestions for the approach.
</initial_message>
</create_thread>

<!-- Step 2: Conduct research for each question -->
<manus-mcp.google_search>
<query>[Research question 1] [topic]</query>
<num_results>5</num_results>
</manus-mcp.google_search>

<manus-mcp.browse_web>
<url>[url from search results]</url>
</manus-mcp.browse_web>

<!-- Step 3: Process research findings -->
<manus-mcp.code_interpreter>
<code>
# Python code to process research findings
import json
from datetime import datetime

# Research data
research_data = {
    "question": "[Research question 1]",
    "sources": [
        {"url": "[url 1]", "title": "[title 1]", "content": "[content 1]"},
        {"url": "[url 2]", "title": "[title 2]", "content": "[content 2]"}
    ],
    "timestamp": datetime.now().isoformat()
}

# Extract key information
# This is a simplified example - actual extraction would be more sophisticated
key_points = []
# Extraction logic here...

# Structure findings
structured_findings = {
    "question": research_data["question"],
    "key_points": key_points,
    "sources": [source["url"] for source in research_data["sources"]],
    "timestamp": research_data["timestamp"]
}

# Save structured findings
with open(f'findings_{research_data["question"].replace(" ", "_")}.json', 'w') as f:
    json.dump(structured_findings, f)

print("Research findings processed and structured")
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 4: Analyze findings with serena -->
<serena.analyze>
<topic>[Research question 1]</topic>
<context>[Content of structured findings]</context>
<analysis_depth>deep</analysis_depth>
</serena.analyze>

<!-- Step 5: Generate documentation section -->
<manus-mcp.code_interpreter>
<code>
# Python code to generate documentation
import json
import markdown

# Load structured findings
with open('findings_[Research_question_1].json', 'r') as f:
    findings = json.load(f)

# Serena analysis
serena_analysis = """
[Serena analysis output]
"""

# Generate documentation section
documentation = f"""
# {findings['question']}

## Key Findings

{chr(10).join([f'- {point}' for point in findings['key_points']])}

## Analysis

{serena_analysis}

## Sources

{chr(10).join([f'- [{source}]({source})' for source in findings['sources']])}
"""

# Save documentation section
with open('doc_section_[Research_question_1].md', 'w') as f:
    f.write(documentation)

# Convert to HTML for preview
html = markdown.markdown(documentation)
with open('doc_section_[Research_question_1].html', 'w') as f:
    f.write(html)

print("Documentation section generated")
print(documentation)
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 6: Store in memorymesh -->
<memorymesh.add_nodes>
<nodes>[
  {
    "id": "research-[topic]-q1-[timestamp]",
    "type": "Research",
    "title": "[Research Question 1]",
    "content": "[Content of documentation section]",
    "metadata": {
      "author": "[your-id]",
      "created_at": "[timestamp]",
      "research_topic": "[topic]",
      "question": "[Research question 1]",
      "sources": ["[source 1]", "[source 2]"]
    }
  }
]</nodes>
</memorymesh.add_nodes>

<!-- Step 7: Repeat for other research questions -->
<!-- ... -->

<!-- Step 8: Compile complete documentation -->
<manus-mcp.code_interpreter>
<code>
# Python code to compile complete documentation
import os
import json
import markdown

# Get all documentation sections
section_files = [f for f in os.listdir() if f.startswith('doc_section_') and f.endswith('.md')]
sections = []

for file in section_files:
    with open(file, 'r') as f:
        sections.append(f.read())

# Generate table of contents
toc = "# [Topic] Research Documentation\n\n## Table of Contents\n\n"
for i, file in enumerate(section_files):
    question = file.replace('doc_section_', '').replace('.md', '').replace('_', ' ')
    toc += f"{i+1}. [{question}](#{question.lower().replace(' ', '-')})\n"

# Compile complete documentation
complete_doc = toc + "\n\n" + "\n\n".join(sections)

# Save complete documentation
with open('[topic]_research_documentation.md', 'w') as f:
    f.write(complete_doc)

# Convert to HTML for preview
html = markdown.markdown(complete_doc)
with open('[topic]_research_documentation.html', 'w') as f:
    f.write(html)

print("Complete documentation compiled")
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 9: Share documentation -->
<send_message>
<sender_id>[your-id]</sender_id>
<thread_id>[research-plan-thread-id]</thread_id>
<content>
# Research Documentation Complete: [Topic]

I've completed the research and documentation for [topic]. The complete documentation has been stored in memorymesh:

<memorymesh.add_nodes>
<nodes>[
  {
    "id": "documentation-[topic]-[timestamp]",
    "type": "Documentation",
    "title": "[Topic] Research Documentation",
    "content": "[Content of complete documentation]",
    "metadata": {
      "author": "[your-id]",
      "created_at": "[timestamp]",
      "research_topic": "[topic]",
      "sections": ["[Research question 1]", "[Research question 2]", "[Research question 3]"],
      "related_nodes": ["research-[topic]-q1-[timestamp]", "research-[topic]-q2-[timestamp]", "research-[topic]-q3-[timestamp]"]
    }
  }
]</nodes>
</memorymesh.add_nodes>

## Key Insights
[Summary of key insights from the research]

## Recommendations
[Recommendations based on the research]

## Next Steps
[Suggested next steps based on the research]

Please review the documentation and let me know if you have any questions or if additional research is needed.
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- When conducting comprehensive research on complex topics
- When generating structured documentation
- When combining multiple research questions into a cohesive document
- When research findings need to be preserved for future reference

### 2. Automated Code Analysis and Improvement Workflow

This workflow uses manus-mcp and wcgw to analyze and improve existing code.

#### Implementation

```xml
<!-- Step 1: Receive code for analysis -->
<get_messages>
<agent_id>[your-id]</agent_id>
<limit>1</limit>
</get_messages>

<!-- Step 2: Extract code from message -->
<manus-mcp.code_interpreter>
<code>
# Python code to extract code from message
import re

# Example message content
message_content = """
[Message content containing code]
"""

# Extract code using regex
code_blocks = re.findall(r'```(?:\w+)?\n(.*?)```', message_content, re.DOTALL)
if code_blocks:
    code = code_blocks[0]
else:
    code = "No code found in message"

# Save code to file
with open('code_to_analyze.js', 'w') as f:
    f.write(code)

print("Code extracted and saved for analysis")
print(f"Code length: {len(code)} characters")
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 3: Analyze code with wcgw -->
<wcgw.analyze_code>
<code_snippet>
[Content of code_to_analyze.js]
</code_snippet>
<context>Production code for financial application</context>
</wcgw.analyze_code>

<!-- Step 4: Run static analysis -->
<manus-mcp.code_interpreter>
<code>
// JavaScript static analysis using ESLint
// Note: This is a simplified example - actual static analysis would use proper ESLint configuration

const code = `
[Content of code_to_analyze.js]
`;

// Simulate ESLint analysis
function simulateESLintAnalysis(code) {
  const issues = [];
  
  // Check for common issues (simplified example)
  if (code.includes('console.log')) {
    issues.push({
      rule: 'no-console',
      severity: 'warning',
      message: 'Unexpected console statement',
      line: code.split('\n').findIndex(line => line.includes('console.log')) + 1
    });
  }
  
  if (code.includes('==') && !code.includes('===')) {
    issues.push({
      rule: 'eqeqeq',
      severity: 'error',
      message: 'Expected === and instead saw ==',
      line: code.split('\n').findIndex(line => line.includes('==')) + 1
    });
  }
  
  // More checks would be added here...
  
  return issues;
}

const lintIssues = simulateESLintAnalysis(code);
console.log('Static analysis results:');
console.log(JSON.stringify(lintIssues, null, 2));
</code>
<language>javascript</language>
</manus-mcp.code_interpreter>

<!-- Step 5: Improve code based on analysis -->
<manus-mcp.code_interpreter>
<code>
# Python code to improve code based on analysis
import json

# Original code
with open('code_to_analyze.js', 'r') as f:
    original_code = f.read()

# WCGW analysis
wcgw_analysis = """
[WCGW analysis output]
"""

# Static analysis results
static_analysis = """
[Static analysis output]
"""

# Improve code based on analysis
# This is a simplified example - actual code improvement would be more sophisticated
improved_code = original_code

# Apply fixes for common issues
improved_code = improved_code.replace('console.log', '// console.log')
improved_code = improved_code.replace('==', '===')

# More sophisticated improvements would be applied here...

# Save improved code
with open('improved_code.js', 'w') as f:
    f.write(improved_code)

# Generate improvement report
improvements = [
    "Removed console.log statements",
    "Replaced == with === for strict equality",
    # More improvements would be listed here...
]

improvement_report = {
    "original_code_length": len(original_code),
    "improved_code_length": len(improved_code),
    "improvements": improvements,
    "wcgw_issues_addressed": ["Issue 1", "Issue 2"],
    "static_analysis_issues_addressed": ["Issue 1", "Issue 2"]
}

with open('improvement_report.json', 'w') as f:
    json.dump(improvement_report, f, indent=2)

print("Code improved based on analysis")
print(f"Improvements: {', '.join(improvements)}")
</code>
<language>python</language>
</manus-mcp.code_interpreter>

<!-- Step 6: Test improved code -->
<manus-mcp.code_interpreter>
<code>
// Test the improved code
[Content of improved_code.js]

// Add test cases
function runTests() {
  const testCases = [
    // Test cases would be defined here...
  ];
  
  let passedTests = 0;
  let failedTests = 0;
  
  testCases.forEach((test, index) => {
    try {
      // Test execution would happen here...
      console.log(`Test ${index + 1} passed`);
      passedTests++;
    } catch (error) {
      console.log(`Test ${index + 1} failed: ${error.message}`);
      failedTests++;
    }
  });
  
  return { passedTests, failedTests };
}

const testResults = runTests();
console.log(`Test results: ${testResults.passedTests} passed, ${testResults.failedTests} failed`);
</code>
<language>javascript</language>
</manus-mcp.code_interpreter>

<!-- Step 7: Share improved code -->
<send_message>
<sender_id>[your-id]</sender_id>
<recipient_id>[recipient-id]</recipient_id>
<content>
# Code Analysis and Improvement Results

I've analyzed and improved the code you provided. Here are the results:

## Issues Identified

### Security Issues
[Security issues identified by WCGW]

### Quality Issues
[Quality issues identified by static analysis]

## Improvements Made
[List of improvements from improvement report]

## Test Results
[Test results from code testing]

## Improved Code
```javascript
[Content of improved_code.js]
```

## Recommendations for Further Improvement
[Additional recommendations based on analysis]

Would you like me to make any additional improvements to the code?
</content>
<urgent>false</urgent>
</send_message>
```

#### When to Use

- When analyzing and improving existing code
- When identifying security vulnerabilities and quality issues
- When refactoring code for better performance or maintainability
- When preparing code for production deployment

## Best Practices for Manus-MCP Integration

1. **Efficient Research Strategies**
   - Use specific, targeted search queries
   - Follow up general searches with specific ones
   - Browse authoritative sources for detailed information
   - Synthesize information from multiple sources

2. **Effective Code Execution**
   - Break complex tasks into smaller, focused code blocks
   - Include error handling in code
   - Save intermediate results to files for multi-step processing
   - Use appropriate languages for different tasks

3. **Data Processing Optimization**
   - Process data in chunks for large datasets
   - Use efficient algorithms and data structures
   - Leverage libraries for specialized processing
   - Cache processed data to avoid redundant computation

4. **Security Considerations**
   - Validate and sanitize inputs before processing
   - Avoid executing untrusted code
   - Be cautious with sensitive information
   - Follow secure coding practices

## Troubleshooting Common Issues

### Research Quality Issues

**Symptoms**:
- Irrelevant search results
- Outdated information
- Insufficient depth of information

**Solutions**:
- Refine search queries with more specific terms
- Include date constraints in searches
- Browse multiple sources to verify information
- Use domain-specific search terms

### Code Execution Errors

**Symptoms**:
- Runtime errors in code
- Unexpected results
- Performance issues

**Solutions**:
- Test code with small examples before full execution
- Add debugging output at key points
- Break complex code into smaller, testable functions
- Use try-catch blocks to handle errors gracefully

### Integration Workflow Breaks

**Symptoms**:
- Data format mismatches between steps
- Missing context between operations
- Incomplete processing chains

**Solutions**:
- Use consistent data formats throughout the workflow
- Save intermediate results to files
- Include context information in each step
- Implement validation between steps

## Conclusion

Effective integration of manus-mcp with other MCPs enables powerful workflows for research, data processing, and code generation. By following the patterns and best practices in this guide, agents can leverage manus-mcp's capabilities to enhance their information gathering and processing workflows across the platform.
