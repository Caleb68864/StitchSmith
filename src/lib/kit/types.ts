import type { Piece } from '../pattern-engine/graph/Piece.js';

export interface KitMember { id: string; label: string; quantity: number; project: { schemaVersion: number; generatorId: string; projectName?: string; inputs: Record<string, unknown> } }
export interface KitDensities { fabricGsm: Record<string, number>; stripGPerM: Record<string, number> }
export interface KitFile { schemaVersion: 1; kind: 'stitchsmith-kit'; name: string; createdAt: string; updatedAt: string; members: KitMember[]; densities: KitDensities; fabricWidthMm?: number; napMaterialIds?: string[] }
export interface KitHardwareItem { id: string; name: string; quantity: number; notes?: string }
export interface ResolvedMember { id: string; label: string; quantity: number; generatorId: string; pieces: Piece[]; hardware: KitHardwareItem[] }
