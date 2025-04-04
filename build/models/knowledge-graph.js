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
export function createEntity(name, entityType, observations) {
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
export function createRelation(from, to, relationType, weight = 1) {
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
    constructor() {
        this.entities = new Map();
        this.relations = new Set();
    }
    // Generate a relation key for storage
    getRelationKey(from, to, relationType) {
        return `${from}|${relationType}|${to}`;
    }
    // Parse a relation key into components
    parseRelationKey(key) {
        const [from, relationType, to] = key.split('|');
        return { from, relationType, to };
    }
    // Store an entity
    storeEntity(entity) {
        this.entities.set(entity.name, entity);
    }
    // Store multiple entities
    storeEntities(entities) {
        for (const entity of entities) {
            this.storeEntity(entity);
        }
    }
    // Store a relation
    storeRelation(relation) {
        const key = this.getRelationKey(relation.from, relation.to, relation.relationType);
        this.relations.add(key);
    }
    // Store multiple relations
    storeRelations(relations) {
        for (const relation of relations) {
            this.storeRelation(relation);
        }
    }
    // Get an entity by name
    getEntity(name) {
        return this.entities.get(name);
    }
    // Get multiple entities by name
    getEntities(names) {
        return names
            .map(name => this.entities.get(name))
            .filter((entity) => entity !== undefined);
    }
    // Get all entities
    getAllEntities() {
        return Array.from(this.entities.values());
    }
    // Get all relations
    getAllRelations() {
        const relations = [];
        for (const key of this.relations) {
            const { from, relationType, to } = this.parseRelationKey(key);
            const fromEntity = this.entities.get(from);
            const toEntity = this.entities.get(to);
            if (fromEntity && toEntity) {
                relations.push({
                    from,
                    to,
                    relationType,
                    weight: 1, // Default weight
                    created: fromEntity.created,
                    updated: fromEntity.updated
                });
            }
        }
        return relations;
    }
    // Add observations to an entity
    addObservations(entityName, observations) {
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
    removeObservations(entityName, observations) {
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
    deleteEntity(name) {
        return this.entities.delete(name);
    }
    // Delete multiple entities
    deleteEntities(names) {
        const deletedNames = [];
        for (const name of names) {
            if (this.deleteEntity(name)) {
                deletedNames.push(name);
            }
        }
        return deletedNames;
    }
    // Delete a relation
    deleteRelation(from, to, relationType) {
        const key = this.getRelationKey(from, to, relationType);
        return this.relations.delete(key);
    }
    // Delete multiple relations
    deleteRelations(relations) {
        let count = 0;
        for (const { from, to, relationType } of relations) {
            if (this.deleteRelation(from, to, relationType)) {
                count++;
            }
        }
        return count;
    }
    // Search for entities matching a query
    searchEntities(query) {
        const lowercaseQuery = query.toLowerCase();
        const results = [];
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
    getGraph() {
        return {
            entities: this.getAllEntities(),
            relations: this.getAllRelations()
        };
    }
}
// Create a singleton instance for use across the application
export const knowledgeGraphStore = new KnowledgeGraphStore();
