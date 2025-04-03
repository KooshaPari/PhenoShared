import { LiteMCP } from 'litemcp';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb, updateDb, dbTransaction } from '../utils/db';

// Define entity and relation schemas
const EntitySchema = z.object({
  name: z.string().describe('Unique identifier for the entity'),
  entityType: z.string().describe('Classification of the entity'),
  observations: z.array(z.string()).describe('List of properties or facts about the entity'),
  metadata: z.record(z.any()).optional().describe('Additional optional metadata')
});

const RelationSchema = z.object({
  from: z.string().describe('Source entity name'),
  to: z.string().describe('Target entity name'),
  relationType: z.string().describe('Type of relationship'),
  weight: z.number().min(0).max(1).default(1).describe('Strength/confidence of the relation (0.0-1.0)')
});

export function registerKnowledgeGraphTools(server: LiteMCP) {
  // Add Entities Tool
  server.addTool({
    name: 'add_nodes',
    description: 'Add multiple new nodes in the knowledge graph',
    parameters: z.object({
      nodes: z.array(z.object({
        name: z.string().describe('The name of the node'),
        nodeType: z.string().describe('The type of the node'),
        metadata: z.array(z.string()).describe('An array of metadata contents associated with the node')
      }))
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          if (!db.knowledge.entities) {
            db.knowledge.entities = {};
          }
          
          const createdEntities = [];
          
          for (const node of args.nodes) {
            // Check if entity already exists
            if (db.knowledge.entities[node.name]) {
              throw new Error(`Entity ${node.name} already exists`);
            }
            
            // Create entity
            const entity = {
              name: node.name,
              entityType: node.nodeType,
              observations: node.metadata,
              created: new Date().toISOString(),
              updated: new Date().toISOString()
            };
            
            db.knowledge.entities[node.name] = entity;
            createdEntities.push(entity);
          }
          
          return { entities: createdEntities };
        });
      } catch (error) {
        console.error('Error adding nodes:', error);
        throw error;
      }
    }
  });

  // Update Entities Tool
  server.addTool({
    name: 'update_nodes',
    description: 'Update existing nodes in the knowledge graph',
    parameters: z.object({
      nodes: z.array(z.object({
        name: z.string().describe('The name of the node to update'),
        nodeType: z.string().optional().describe('The new type of the node'),
        metadata: z.array(z.string()).optional().describe('An array of new metadata contents for the node')
      }))
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          if (!db.knowledge.entities) {
            db.knowledge.entities = {};
          }
          
          const updatedEntities = [];
          
          for (const node of args.nodes) {
            // Check if entity exists
            if (!db.knowledge.entities[node.name]) {
              throw new Error(`Entity ${node.name} does not exist`);
            }
            
            const entity = db.knowledge.entities[node.name];
            
            // Update entity
            if (node.nodeType) {
              entity.entityType = node.nodeType;
            }
            
            if (node.metadata) {
              entity.observations = node.metadata;
            }
            
            entity.updated = new Date().toISOString();
            
            db.knowledge.entities[node.name] = entity;
            updatedEntities.push(entity);
          }
          
          return { entities: updatedEntities };
        });
      } catch (error) {
        console.error('Error updating nodes:', error);
        throw error;
      }
    }
  });

  // Add Edges Tool
  server.addTool({
    name: 'add_edges',
    description: 'Add multiple new edges between nodes in the knowledge graph',
    parameters: z.object({
      edges: z.array(z.object({
        from: z.string().describe('The name of the node where the edge starts'),
        to: z.string().describe('The name of the node where the edge ends'),
        edgeType: z.string().describe('The type of the edge'),
        weight: z.number().min(0).max(1).default(1).optional().describe('Optional edge weight (0-1 range)')
      }))
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          if (!db.knowledge.entities) {
            db.knowledge.entities = {};
          }
          
          if (!db.knowledge.relations) {
            db.knowledge.relations = [];
          }
          
          const createdRelations = [];
          
          for (const edge of args.edges) {
            // Check if source and target entities exist
            if (!db.knowledge.entities[edge.from]) {
              throw new Error(`Source entity ${edge.from} does not exist`);
            }
            
            if (!db.knowledge.entities[edge.to]) {
              throw new Error(`Target entity ${edge.to} does not exist`);
            }
            
            // Check if relation already exists
            const existingRelation = db.knowledge.relations.find(
              r => r.from === edge.from && r.to === edge.to && r.relationType === edge.edgeType
            );
            
            if (existingRelation) {
              throw new Error(`Relation from ${edge.from} to ${edge.to} with type ${edge.edgeType} already exists`);
            }
            
            // Create relation
            const relation = {
              id: uuidv4(),
              from: edge.from,
              to: edge.to,
              relationType: edge.edgeType,
              weight: edge.weight || 1.0,
              created: new Date().toISOString(),
              updated: new Date().toISOString()
            };
            
            db.knowledge.relations.push(relation);
            createdRelations.push(relation);
          }
          
          return { relations: createdRelations };
        });
      } catch (error) {
        console.error('Error adding edges:', error);
        throw error;
      }
    }
  });

  // Delete Edges Tool
  server.addTool({
    name: 'delete_edges',
    description: 'Delete multiple edges from the knowledge graph',
    parameters: z.object({
      edges: z.array(z.object({
        from: z.string().describe('The name of the node where the edge starts'),
        to: z.string().describe('The name of the node where the edge ends'),
        edgeType: z.string().describe('The type of the edge')
      }))
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          if (!db.knowledge.relations) {
            db.knowledge.relations = [];
          }
          
          const deletedRelations = [];
          
          for (const edge of args.edges) {
            // Filter out relations that match criteria
            const initialCount = db.knowledge.relations.length;
            
            db.knowledge.relations = db.knowledge.relations.filter(relation => {
              const matches = 
                relation.from === edge.from && 
                relation.to === edge.to && 
                relation.relationType === edge.edgeType;
              
              if (matches) {
                deletedRelations.push(relation);
              }
              
              return !matches;
            });
            
            const deletedCount = initialCount - db.knowledge.relations.length;
            
            if (deletedCount === 0) {
              console.warn(`No relation found from ${edge.from} to ${edge.to} with type ${edge.edgeType}`);
            }
          }
          
          return { deleted: deletedRelations };
        });
      } catch (error) {
        console.error('Error deleting edges:', error);
        throw error;
      }
    }
  });

  // Delete Nodes Tool
  server.addTool({
    name: 'delete_nodes',
    description: 'Delete multiple nodes and their associated edges from the knowledge graph',
    parameters: z.object({
      nodeNames: z.array(z.string()).describe('An array of node names to delete')
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          if (!db.knowledge.entities) {
            db.knowledge.entities = {};
          }
          
          if (!db.knowledge.relations) {
            db.knowledge.relations = [];
          }
          
          const deletedEntities = [];
          const deletedRelations = [];
          
          for (const nodeName of args.nodeNames) {
            // Check if entity exists
            if (!db.knowledge.entities[nodeName]) {
              console.warn(`Entity ${nodeName} does not exist`);
              continue;
            }
            
            // Delete entity
            deletedEntities.push(db.knowledge.entities[nodeName]);
            delete db.knowledge.entities[nodeName];
            
            // Delete all relations involving this entity
            const initialRelationCount = db.knowledge.relations.length;
            
            db.knowledge.relations = db.knowledge.relations.filter(relation => {
              const involves = relation.from === nodeName || relation.to === nodeName;
              
              if (involves) {
                deletedRelations.push(relation);
              }
              
              return !involves;
            });
          }
          
          return { 
            deletedEntities,
            deletedRelations
          };
        });
      } catch (error) {
        console.error('Error deleting nodes:', error);
        throw error;
      }
    }
  });

  // Search Nodes Tool
  server.addTool({
    name: 'search_nodes',
    description: 'Search for nodes in the knowledge graph based on a query',
    parameters: z.object({
      query: z.string().describe('The search query to match against node names, types, and metadata content')
    }),
    execute: async (args) => {
      try {
        const db = await getDb();
        
        if (!db.knowledge.entities) {
          return { results: [] };
        }
        
        const query = args.query.toLowerCase();
        const results = [];
        
        // Search through entities
        for (const entityName in db.knowledge.entities) {
          const entity = db.knowledge.entities[entityName];
          let matchScore = 0;
          let matchDetails = [];
          
          // Check name
          if (entity.name.toLowerCase().includes(query)) {
            matchScore += 3;
            matchDetails.push(`name match: "${entity.name}"`);
          }
          
          // Check type
          if (entity.entityType.toLowerCase().includes(query)) {
            matchScore += 2;
            matchDetails.push(`type match: "${entity.entityType}"`);
          }
          
          // Check observations
          for (const observation of entity.observations) {
            if (observation.toLowerCase().includes(query)) {
              matchScore += 1;
              matchDetails.push(`observation match: "${observation.substring(0, 30)}..."`);
              break; // Only count one observation match
            }
          }
          
          if (matchScore > 0) {
            results.push({
              entity,
              score: matchScore,
              matchDetails: matchDetails.join(', ')
            });
          }
        }
        
        // Sort by score (highest first)
        results.sort((a, b) => b.score - a.score);
        
        return { 
          results,
          query,
          total: results.length
        };
      } catch (error) {
        console.error('Error searching nodes:', error);
        throw error;
      }
    }
  });

  // Read Graph Tool
  server.addTool({
    name: 'read_graph',
    description: 'Read the entire knowledge graph',
    parameters: z.object({}),
    execute: async () => {
      try {
        const db = await getDb();
        
        if (!db.knowledge.entities) {
          db.knowledge.entities = {};
        }
        
        if (!db.knowledge.relations) {
          db.knowledge.relations = [];
        }
        
        // Get statistics
        const entityCount = Object.keys(db.knowledge.entities).length;
        const relationCount = db.knowledge.relations.length;
        const entityTypes = new Set();
        const relationTypes = new Set();
        
        Object.values(db.knowledge.entities).forEach(entity => {
          entityTypes.add(entity.entityType);
        });
        
        db.knowledge.relations.forEach(relation => {
          relationTypes.add(relation.relationType);
        });
        
        return {
          entities: db.knowledge.entities,
          relations: db.knowledge.relations,
          stats: {
            entityCount,
            relationCount,
            entityTypes: Array.from(entityTypes),
            relationTypes: Array.from(relationTypes)
          }
        };
      } catch (error) {
        console.error('Error reading graph:', error);
        throw error;
      }
    }
  });

  // Open Nodes Tool
  server.addTool({
    name: 'open_nodes',
    description: 'Open specific nodes in the knowledge graph by their names',
    parameters: z.object({
      names: z.array(z.string()).describe('An array of node names to retrieve')
    }),
    execute: async (args) => {
      try {
        const db = await getDb();
        
        if (!db.knowledge.entities) {
          db.knowledge.entities = {};
        }
        
        if (!db.knowledge.relations) {
          db.knowledge.relations = [];
        }
        
        const entities = {};
        const notFound = [];
        
        // Get requested entities
        for (const name of args.names) {
          if (db.knowledge.entities[name]) {
            entities[name] = db.knowledge.entities[name];
          } else {
            notFound.push(name);
          }
        }
        
        // Get relations between these entities
        const relations = db.knowledge.relations.filter(relation => 
          args.names.includes(relation.from) && args.names.includes(relation.to)
        );
        
        return {
          entities,
          relations,
          notFound
        };
      } catch (error) {
        console.error('Error opening nodes:', error);
        throw error;
      }
    }
  });

  // Add Metadata Tool
  server.addTool({
    name: 'add_metadata',
    description: 'Add new metadata to existing nodes in the knowledge graph',
    parameters: z.object({
      metadata: z.array(z.object({
        nodeName: z.string().describe('The name of the node to add the metadata to'),
        contents: z.array(z.string()).describe('An array of metadata contents to add')
      }))
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          if (!db.knowledge.entities) {
            db.knowledge.entities = {};
          }
          
          const updatedEntities = [];
          
          for (const item of args.metadata) {
            // Check if entity exists
            if (!db.knowledge.entities[item.nodeName]) {
              throw new Error(`Entity ${item.nodeName} does not exist`);
            }
            
            const entity = db.knowledge.entities[item.nodeName];
            
            // Add new observations
            entity.observations = [...entity.observations, ...item.contents];
            entity.updated = new Date().toISOString();
            
            db.knowledge.entities[item.nodeName] = entity;
            updatedEntities.push(entity);
          }
          
          return { entities: updatedEntities };
        });
      } catch (error) {
        console.error('Error adding metadata:', error);
        throw error;
      }
    }
  });

  // Delete Metadata Tool
  server.addTool({
    name: 'delete_metadata',
    description: 'Delete specific metadata from nodes in the knowledge graph',
    parameters: z.object({
      deletions: z.array(z.object({
        nodeName: z.string().describe('The name of the node containing the metadata'),
        metadata: z.array(z.string()).describe('An array of metadata to delete')
      }))
    }),
    execute: async (args) => {
      try {
        return await dbTransaction(async (db) => {
          if (!db.knowledge.entities) {
            db.knowledge.entities = {};
          }
          
          const updatedEntities = [];
          
          for (const item of args.deletions) {
            // Check if entity exists
            if (!db.knowledge.entities[item.nodeName]) {
              throw new Error(`Entity ${item.nodeName} does not exist`);
            }
            
            const entity = db.knowledge.entities[item.nodeName];
            
            // Remove specified observations
            entity.observations = entity.observations.filter(
              obs => !item.metadata.includes(obs)
            );
            
            entity.updated = new Date().toISOString();
            
            db.knowledge.entities[item.nodeName] = entity;
            updatedEntities.push(entity);
          }
          
          return { entities: updatedEntities };
        });
      } catch (error) {
        console.error('Error deleting metadata:', error);
        throw error;
      }
    }
  });
}
