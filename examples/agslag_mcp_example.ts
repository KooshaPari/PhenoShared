/**
 * AGSLAG MCP Example
 * 
 * This file demonstrates how to use the AGSLAG MCP integration.
 */

import { AgslagMcpIntegration } from '../integration/agslag_mcp_integration';

/**
 * Example: Research and Knowledge Acquisition
 */
async function researchExample() {
  console.log('=== Research and Knowledge Acquisition Example ===');
  
  const integration = new AgslagMcpIntegration();
  
  try {
    // Conduct comprehensive research
    const researchResults = await integration.conductComprehensiveResearch(
      'Artificial Intelligence',
      'comprehensive'
    );
    
    console.log('Research Results:');
    console.log(`Node ID: ${researchResults.node_id}`);
    console.log(`Summary: ${researchResults.summary.substring(0, 100)}...`);
    console.log(`Key Findings: ${researchResults.key_findings.length} findings`);
    
    // Store the research knowledge
    const storedKnowledge = await integration.storeResearchKnowledge({
      title: 'AI Research',
      summary: researchResults.summary,
      sources: researchResults.key_findings,
      tags: ['AI', 'research', 'technology'],
      query: 'Artificial Intelligence'
    });
    
    console.log(`Stored Knowledge Node IDs: ${storedKnowledge.node_ids.join(', ')}`);
    
    // Search for the stored knowledge
    const searchResults = await integration.searchKnowledge('AI');
    
    console.log(`Search Results: ${searchResults.length} nodes found`);
    
    return researchResults;
  } catch (error) {
    console.error('Error in research example:', error);
    throw error;
  }
}

/**
 * Example: Code Development
 */
async function developmentExample() {
  console.log('=== Code Development Example ===');
  
  const integration = new AgslagMcpIntegration();
  
  try {
    // Develop code using TDD
    const developmentResults = await integration.developWithTDD({
      topic: 'User Authentication',
      description: 'Implement a secure user authentication system with password hashing and JWT tokens',
      language: 'TypeScript',
      framework: 'Express',
      test_framework: 'Jest'
    });
    
    console.log('Development Results:');
    console.log(`Node ID: ${developmentResults.node_id}`);
    console.log(`Code Length: ${developmentResults.code.length} characters`);
    console.log(`Tests Length: ${developmentResults.tests.length} characters`);
    console.log(`Test Coverage: ${developmentResults.test_coverage}%`);
    console.log(`Quality Score: ${developmentResults.quality_score}`);
    
    // Store the code knowledge
    const storedKnowledge = await integration.storeCodeKnowledge({
      title: 'User Authentication Implementation',
      implementation: developmentResults.code,
      language: 'TypeScript',
      purpose: 'Secure user authentication with JWT',
      tags: ['authentication', 'security', 'typescript', 'express'],
      author: 'AGSLAG'
    });
    
    console.log(`Stored Knowledge Node IDs: ${storedKnowledge.node_ids.join(', ')}`);
    
    return developmentResults;
  } catch (error) {
    console.error('Error in development example:', error);
    throw error;
  }
}

/**
 * Example: Risk Analysis
 */
async function riskAnalysisExample() {
  console.log('=== Risk Analysis Example ===');
  
  const integration = new AgslagMcpIntegration();
  
  try {
    // Analyze risks
    const riskAnalysisResults = await integration.analyzeAndMitigateRisks(
      'A cloud-based data storage system with user-generated content',
      'healthcare',
      ['security', 'compliance', 'performance', 'reliability']
    );
    
    console.log('Risk Analysis Results:');
    console.log(`Node ID: ${riskAnalysisResults.node_id}`);
    console.log(`Risks: ${riskAnalysisResults.risks.length} identified`);
    console.log(`Mitigations: ${riskAnalysisResults.mitigations.length} strategies`);
    console.log(`Overall Risk Level: ${riskAnalysisResults.overall_risk_level}`);
    
    return riskAnalysisResults;
  } catch (error) {
    console.error('Error in risk analysis example:', error);
    throw error;
  }
}

/**
 * Example: Collaborative Research
 */
async function collaborativeResearchExample() {
  console.log('=== Collaborative Research Example ===');
  
  const integration = new AgslagMcpIntegration();
  
  try {
    // Conduct collaborative research
    const collaborativeResults = await integration.conductCollaborativeResearch(
      'Quantum Computing',
      {
        coordinator: 'coordinator-agent',
        researcher: 'researcher-agent',
        analyst: 'analyst-agent',
        documentor: 'documentor-agent'
      }
    );
    
    console.log('Collaborative Research Results:');
    console.log(`Node ID: ${collaborativeResults.node_id}`);
    console.log(`Thread ID: ${collaborativeResults.thread_id}`);
    console.log(`Summary: ${collaborativeResults.summary.substring(0, 100)}...`);
    console.log(`Key Findings: ${collaborativeResults.key_findings.length} findings`);
    console.log(`Contributors: ${collaborativeResults.contributors.join(', ')}`);
    
    return collaborativeResults;
  } catch (error) {
    console.error('Error in collaborative research example:', error);
    throw error;
  }
}

/**
 * Example: Multi-Agent Development
 */
async function multiAgentDevelopmentExample() {
  console.log('=== Multi-Agent Development Example ===');
  
  const integration = new AgslagMcpIntegration();
  
  try {
    // Develop with multiple agents
    const developmentResults = await integration.developWithMultipleAgents(
      {
        topic: 'E-commerce API',
        description: 'Implement a RESTful API for an e-commerce platform with product, user, and order management',
        language: 'TypeScript',
        framework: 'NestJS'
      },
      {
        architect: 'architect-agent',
        developer: 'developer-agent',
        reviewer: 'reviewer-agent',
        researcher: 'researcher-agent',
        documentation: 'documentation-agent',
        coordinator: 'coordinator-agent'
      }
    );
    
    console.log('Multi-Agent Development Results:');
    console.log(`Node ID: ${developmentResults.node_id}`);
    console.log(`Thread ID: ${developmentResults.thread_id}`);
    console.log(`Code Length: ${developmentResults.code.length} characters`);
    console.log(`Tests Length: ${developmentResults.tests.length} characters`);
    console.log(`Documentation Length: ${developmentResults.documentation.length} characters`);
    console.log(`Quality Score: ${developmentResults.quality_score}`);
    
    return developmentResults;
  } catch (error) {
    console.error('Error in multi-agent development example:', error);
    throw error;
  }
}

/**
 * Run all examples
 */
async function runAllExamples() {
  try {
    console.log('\n=== Starting AGSLAG MCP Examples ===\n');
    
    await researchExample();
    console.log('\n');
    
    await developmentExample();
    console.log('\n');
    
    await riskAnalysisExample();
    console.log('\n');
    
    await collaborativeResearchExample();
    console.log('\n');
    
    await multiAgentDevelopmentExample();
    console.log('\n');
    
    console.log('=== All Examples Completed Successfully ===');
  } catch (error) {
    console.error('Error running examples:', error);
  }
}

// Run the examples if this file is executed directly
if (require.main === module) {
  runAllExamples().catch(console.error);
}

// Export the examples for use in other files
export {
  researchExample,
  developmentExample,
  riskAnalysisExample,
  collaborativeResearchExample,
  multiAgentDevelopmentExample,
  runAllExamples
};
