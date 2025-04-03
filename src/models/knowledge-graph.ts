// src/models/knowledge-graph.ts

import { z } from 'zod';

// Entity Schema - The fundamental unit representing a concept or object
export const EntitySchema = z.object({
  name: z.string().describe('Unique identifier for the entity'),
  entityType: z.string().describe('Classification of the entity'),
  observations: z.array(z.string()).describe('List of properties or facts about the entity'),
  metadata: z.record(z.any()).optional().describe('Additional optional metadata'),
  created: z.string().describe('ISO timestamp of creation'),
  updated: z.string().describe('ISO timestamp of last update')
});

// Relation Schema - Represents a directional connection between two entities
export const RelationSchema = z.object({
  from: z.string().describe('Source entity name'),
  to: z.string().describe('Target entity name'),
  relationType: z.string().describe('Type of relationship'),
  weight: z.number().min(0).max(1).default(1).describe('Strength/confidence of the relation (0.0-1.0)'),
  metadata: z.record(z.any()).optional().describe('Additional optional metadata'),
  created: z.string().describe('ISO timestamp of creation'),
  updated: z.string().describe('ISO timestamp of last update')
});

// TypeScript types derived from Zod schemas
export type Entity = z.infer<typeof EntitySchema>;
export type Relation = z.infer<typeof RelationSchema>;

// Entity creation parameter schema
export const CreateEntitiesParamsSchema = z.object({
  entities: z.array(z.object({
    name: z.string().describe('Entity identifier'),
    entityType: z.string().describe('Type of entity'),
    observations: z.array(z.string()).describe('Array of observation content')
  }))
});

// Relation creation parameter schema
export const CreateRelationsParamsSchema = z.object({
  relations: z.array(z.object({
    from: z.string().describe('Source entity name'),
    to: z.string().describe('Target entity name'),
    relationType: z.string().describe('Type of relation'),
    weight: z.number().min(0).max(1).optional().default(1).describe('Relation weight (0.0-1.0)')
  }))
});

// Observation addition parameter schema
export const AddObservationsParamsSchema = z.object({
  observations: z.array(z.object({
    entityName: z.string().describe('Target entity name'),
    contents: z.array(z.string()).describe('Array of observation contents to add')
  }))
});

// Observation deletion parameter schema
export const DeleteObservationsParamsSchema = z.object({
  deletions: z.array(z.object({
    entityName: z.string().describe('Target entity name'),
    observations: z.array(z.string()).describe('Array of observations to delete')
  }))
});

// Entity deletion parameter schema
export const DeleteEntitiesParamsSchema = z.object({
  entityNames: z.array(z.string()).describe('Array of entity names to delete')
});

// Relation deletion parameter schema
export const DeleteRelationsParamsSchema = z.object({
  relations: z.array(z.object({
    from: z.string().describe('Source entity name'),
    to: z.string().describe('Target entity name'),
    relationType: z.string().describe('Type of relation')
  }))
});

// Search parameter schema
export const SearchNodesParamsSchema = z.object({
  query: z.string().describe('Search string to match against entity names, types, and observations')
});

// Open nodes parameter schema
export const OpenNodesParamsSchema = z.object({
  names: z.array(z.string()).describe('Array of entity names to retrieve')
});

// Factory functions for creating objects with proper types

/**
 * Create a new Entity
 */
export function createEntity(name: string, entityType: string, observations: string[]): Entity {
  const timestamp = new Date().toISOString();
  return {
    name,
    entityType,
    observations,
    created: timestamp,
    updated: timestamp
  };
}

/**
 * Create a new Relation
 */
export function createRelation(
  from: string, 
  to: string, 
  relationType: string,
  weight: number = 1
): Relation {
  const timestamp = new Date().toISOString();
  return {
    from,
    to,
    relationType,
    weight,
    created: timestamp,
    updated: timestamp
  };
}

/**
 * In-memory storage for knowledge graph (for development/testing)
 */
export class KnowledgeGraphStore {
  private entities: Map<string, Entity> = new Map();
  private relations: Set<string> = new Set();
  
  // Generate a relation key for storage
  private getRelationKey(from: string, to: string, relationType: string): string {
    return `${from}|${relationType}|${to}`;
  }
  
  // Parse a relation key into components
  private parseRelationKey(key: string): { from: string, relationType: string, to: string } {
    const [from, relationType, to] = key.split('|');
    return { from, relationType, to };
  }
  
  // Store an entity
  public storeEntity(entity: Entity): void {
    this.entities.set(entity.name, entity);
  }
  
  // Store multiple entities
  public storeEntities(entities: Entity[]): void {
    for (const entity of entities) {
      this.storeEntity(entity);
    }
  }
  
  // Store a relation
  public storeRelation(relation: Relation): void {
    const key = this.getRelationKey(relation.from, relation.to, relation.relationType);
    this.relations.add(key);
  }
  
  // Store multiple relations
  public storeRelations(relations: Relation[]): void {
    for (const relation of relations) {
      this.storeRelation(relation);
    }
  }
  
  // Get an entity by name
  public getEntity(name: string): Entity | undefined {
    return this.entities.get(name);
  }
  
  // Get multiple entities by name
  public getEntities(names: string[]): Entity[] {
    return names
      .map(name => this.entities.get(name))
      .filter((entity): entity is Entity => entity !== undefined);
  }
  
  // Get all entities
  public getAllEntities(): Entity[] {
    return Array.from(this.entities.values());
  }
  
  // Get all relations
  public getAllRelations(): Relation[] {
    const relations: Relation[] = [];
    
    for (const key of this.relations) {
      const { from, relationType, to } = this.parseRelationKey(key);
      const fromEntity = this.entities.get(from);
      const toEntity = this.entities.get(to);
      
      if (fromEntity && toEntity) {
        relations.push({
          from,
          to,
          relationType,
          weight: 1,  // Default weight
          created: fromEntity.created,
          updated: fromEntity.updated
        });
      }
    }
    
    return relations;
  }
  
  // Add observations to an entity
  public addObservations(entityName: string, observations: string[]): Entity | undefined {
    const entity = this.entities.get(entityName);
    if (!entity) {
      return undefined;
    }
    
    const updatedObservations = [...new Set([...entity.observations, ...observations])];
    const updatedEntity = {
      ...entity,
      observations: updatedObservations,
      updated: new Date().toISOString()
    };
    
    this.entities.set(entityName, updatedEntity);
    return updatedEntity;
  }
  
  // Remove observations from an entity
  public removeObservations(entityName: string, observations: string[]): Entity | undefined {
    const entity = this.entities.get(entityName);
    if (!entity) {
      return undefined;
    }
    
    const updatedObservations = entity.observations.filter(obs => !observations.includes(obs));
    const updatedEntity = {
      ...entity,
      observations: updatedObservations,
      updated: new Date().toISOString()
    };
    
    this.entities.set(entityName, updatedEntity);
    return updatedEntity;
  }
  
  // Delete an entity
  public deleteEntity(name: string): boolean {
    return this.entities.delete(name);
  }
  
  // Delete multiple entities
  public deleteEntities(names: string[]): string[] {
    const deletedNames: string[] = [];
    
    for (const name of names) {
      if (this.deleteEntity(name)) {
        deletedNames.push(name);
      }
    }
    
    return deletedNames;
  }
  
  // Delete a relation
  public deleteRelation(from: string, to: string, relationType: string): boolean {
    const key = this.getRelationKey(from, to, relationType);
    return this.relations.delete(key);
  }
  
  // Delete multiple relations
  public deleteRelations(relations: { from: string, to: string, relationType: string }[]): number {
    let count = 0;
    
    for (const { from, to, relationType } of relations) {
      if (this.deleteRelation(from, to, relationType)) {
        count++;
      }
    }
    
    return count;
  }
  
  // Search for entities matching a query
  public searchEntities(query: string): Entity[] {
    const lowercaseQuery = query.toLowerCase();
    const results: Entity[] = [];
    
    for (const entity of this.entities.values()) {
      // Match against name
      if (entity.name.toLowerCase().includes(lowercaseQuery)) {
        results.push(entity);
        continue;
      }
      
      // Match against type
      if (entity.entityType.toLowerCase().includes(lowercaseQuery)) {
        results.push(entity);
        continue;
      }
      
      // Match against observations
      if (entity.observations.some(obs => obs.toLowerCase().includes(lowercaseQuery))) {
        results.push(entity);
        continue;
      }
    }
    
    return results;
  }
  
  // Get the entire knowledge graph
  public getGraph(): { entities: Entity[], relations: Relation[] } {
    return {
      entities: this.getAllEntities(),
      relations: this.getAllRelations()
    };
  }
}

// Create a singleton instance for use across the application
export const knowledgeGraphStore = new KnowledgeGraphStore();
