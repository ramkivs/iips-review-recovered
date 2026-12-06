/**
 * IIPS v3.0 — E2E-025 Engine Integration — Certified Engine Registry (read-only, frozen)
 *
 * Governed registry mapping the 13 Program v1.1 certified sector engines (10 LTS + 3 deferred via D42).
 * This file is the single source for engine ↔ IES ↔ sectorFamily ↔ capabilities
 * used by the EngineApiAdapter, the HTTP adapter, and the frontend API client.
 *
 * Frozen semantics: no engine identity is fabricated. Every entry corresponds to
 * a freeze-manifest + final-readiness-certificate + replay-baseline entry.
 * Adding a new sector (e.g. IES-016 Telecom, IES-020 Materials) requires a new
 * freeze manifest and certification — it is a governance event, never a coding
 * shortcut (see IIPS_v3.0_ENGINE_INTEGRATION_DISCOVERY.md authority block).
 * D42 authorizes expansion from 10 → 13 for IES-016/017/020 (sector.telecom/auto/materials, 1.0.0, calibration 1.0.0).
 */

import { BANKING_ENGINE_ID } from '../sector-engines/banking/BankingEngine';
import { INSURANCE_ENGINE_ID } from '../sector-engines/insurance/InsuranceEngine';
import { CAPITAL_MARKETS_ENGINE_ID } from '../sector-engines/capital-markets/CapitalMarketsEngine';
import { HEALTHCARE_ENGINE_ID } from '../sector-engines/healthcare/HealthcareEngine';
import { HOSPITALITY_ENGINE_ID } from '../sector-engines/hospitality/HospitalityEngine';
import { ENERGY_ENGINE_ID } from '../sector-engines/energy/EnergyEngine';
import { UTILITIES_ENGINE_ID } from '../sector-engines/utilities/UtilitiesEngine';
import { CONSUMER_ENGINE_ID } from '../sector-engines/consumer/ConsumerEngine';
import { INDUSTRIALS_ENGINE_ID } from '../sector-engines/industrials/IndustrialsEngine';
import { TECHNOLOGY_ENGINE_ID } from '../sector-engines/technology/TechnologyEngine';
import { TELECOM_ENGINE_ID } from '../sector-engines/telecom/TelecomEngine';
import { AUTO_ENGINE_ID } from '../sector-engines/auto/AutoEngine';
import { MATERIALS_ENGINE_ID } from '../sector-engines/materials/MaterialsEngine';

import { TELECOM_ENGINE_V2_ID } from '../sector-engines/telecom/TelecomEngineV2';
import { AUTO_ENGINE_V2_ID } from '../sector-engines/auto/AutoEngineV2';
import { MATERIALS_ENGINE_V2_ID } from '../sector-engines/materials/MaterialsEngineV2';
import { CAPITAL_MARKETS_ENGINE_V2_ID } from '../sector-engines/capital-markets/CapitalMarketsEngineV2';
import { ENERGY_ENGINE_V2_ID } from '../sector-engines/energy/EnergyEngineV2';
import { INDUSTRIALS_ENGINE_V2_ID } from '../sector-engines/industrials/IndustrialsEngineV2';
import { INSURANCE_ENGINE_V2_ID } from '../sector-engines/insurance/InsuranceEngineV2';
import { UTILITIES_ENGINE_V2_ID } from '../sector-engines/utilities/UtilitiesEngineV2';

export interface EngineRegistryEntry {
  readonly engineId: string;
  readonly ies: string;
  readonly iesTitle: string;
  readonly sectorFamily: string;
  readonly engineVersion: string;
  readonly secVersion: string;
  readonly semcVersion: string;
  readonly calibrationProfile: string;
  readonly calibrationVersion: string;
  readonly contractVersion: string;
  readonly capabilities: readonly string[];
  readonly ontologyDimensions: 8;
  readonly freezeManifest: string;
  readonly readinessCertificate: string;
}

export type EngineV2VerificationStatus =
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'CERTIFIED';

export interface EngineRegistryEntryV2 extends EngineRegistryEntry {
  readonly engineVersion: '2.0.0';
  readonly calibrationVersion: '2.0.0';
  readonly verificationStatus: EngineV2VerificationStatus;
  readonly verificationGate: 'PA-B4-VER-01';
  readonly frozenBaseline: string;
  readonly liveQualificationAllowed: false;
}

/**
 * The 13 Program v1.1 certified engines — frozen list (10 LTS + 3 deferred via D42).
 * Values mirror the freeze manifests (IES-006…020) and
 * program-v1.1-certification/PROGRAM_v1.1_REPLAY_BASELINE.json v1.1.0.
 * D42 authorizes expansion from 10 → 13 for IES-016/017/020.
 */
export const CERTIFIED_ENGINES: readonly EngineRegistryEntry[] = [
  {
    engineId: BANKING_ENGINE_ID,
    ies: 'IES-006',
    iesTitle: 'Banking Sector Engine',
    sectorFamily: 'Banking',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'banking-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-006 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence'],
    ontologyDimensions: 8,
    freezeManifest: 'iips-platform — IES-006 v1.0 (banking)',
    readinessCertificate: 'program-v1.1-certification (Banking)',
  },
  {
    engineId: INSURANCE_ENGINE_ID,
    ies: 'IES-007',
    iesTitle: 'Insurance Sector Engine',
    sectorFamily: 'Insurance',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'insurance-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-007 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence'],
    ontologyDimensions: 8,
    freezeManifest: 'iips-platform — IES-007 v1.0 (insurance)',
    readinessCertificate: 'program-v1.1-certification (Insurance)',
  },
  {
    engineId: CAPITAL_MARKETS_ENGINE_ID,
    ies: 'IES-008',
    iesTitle: 'Capital Markets Sector Engine',
    sectorFamily: 'Capital Markets',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'capital-markets-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-008 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence'],
    ontologyDimensions: 8,
    freezeManifest: 'iips-platform — IES-008 v1.0 (capital-markets)',
    readinessCertificate: 'program-v1.1-certification (Capital Markets)',
  },
  {
    engineId: HEALTHCARE_ENGINE_ID,
    ies: 'IES-009',
    iesTitle: 'Healthcare Sector Engine',
    sectorFamily: 'Healthcare',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'healthcare-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-009 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence'],
    ontologyDimensions: 8,
    freezeManifest: 'iips-platform — IES-009 v1.0 (healthcare)',
    readinessCertificate: 'program-v1.1-certification (Healthcare)',
  },
  {
    engineId: HOSPITALITY_ENGINE_ID,
    ies: 'IES-010',
    iesTitle: 'Hospitality Sector Engine',
    sectorFamily: 'Hospitality',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'hospitality-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-010 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-010-hospitality/IES-010_FREEZE_MANIFEST.json',
    readinessCertificate: 'iips-platform/IES010_FINAL_READINESS_CERTIFICATE.md',
  },
  {
    engineId: ENERGY_ENGINE_ID,
    ies: 'IES-011',
    iesTitle: 'Energy Sector Engine',
    sectorFamily: 'Energy',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'energy-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-011 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-011-energy/IES-011_FREEZE_MANIFEST.json',
    readinessCertificate: 'iips-platform/IES011_FINAL_READINESS_CERTIFICATE.md',
  },
  {
    engineId: UTILITIES_ENGINE_ID,
    ies: 'IES-012',
    iesTitle: 'Utilities Sector Engine',
    sectorFamily: 'Utilities',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'utilities-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-012 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-012-utilities/IES-012_FREEZE_MANIFEST.json',
    readinessCertificate: 'iips-platform/IES012_FINAL_READINESS_CERTIFICATE.md',
  },
  {
    engineId: CONSUMER_ENGINE_ID,
    ies: 'IES-013',
    iesTitle: 'Consumer Sector Engine',
    sectorFamily: 'Consumer',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'consumer-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-013 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-013-consumer/IES-013_FREEZE_MANIFEST.json',
    readinessCertificate: 'iips-platform/IES013_FINAL_READINESS_CERTIFICATE.md',
  },
  {
    engineId: INDUSTRIALS_ENGINE_ID,
    ies: 'IES-014',
    iesTitle: 'Industrials Sector Engine',
    sectorFamily: 'Industrials',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'industrials-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-014 v1.2 (D15)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-014-industrials/IES-014_FREEZE_MANIFEST.json',
    readinessCertificate: 'iips-platform/IES014_FINAL_READINESS_CERTIFICATE.md',
  },
  {
    engineId: TECHNOLOGY_ENGINE_ID,
    ies: 'IES-015',
    iesTitle: 'Technology Sector Engine',
    sectorFamily: 'Technology',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'technology-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-015 v1.3 (D15)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-015-technology/IES-015_FREEZE_MANIFEST.json',
    readinessCertificate: 'iips-platform/IES015_FINAL_READINESS_CERTIFICATE.md',
  },
  {
    engineId: TELECOM_ENGINE_ID,
    ies: 'IES-016',
    iesTitle: 'Telecommunications Sector Engine',
    sectorFamily: 'Telecommunications',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'telecommunications-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-016 v1.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-016-telecom/IES-016_FREEZE_MANIFEST.json',
    readinessCertificate: 'program-v1.1-certification (Telecommunications)',
  },
  {
    engineId: AUTO_ENGINE_ID,
    ies: 'IES-017',
    iesTitle: 'Automobile Sector Engine',
    sectorFamily: 'Automobile',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'automobile-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-017 v1.0 (Option-A left-to-right summation, re-frozen)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-017-auto/IES-017_FREEZE_MANIFEST.json',
    readinessCertificate: 'program-v1.1-certification (Automobile)',
  },
  {
    engineId: MATERIALS_ENGINE_ID,
    ies: 'IES-020',
    iesTitle: 'Materials & Metals Sector Engine',
    sectorFamily: 'Materials & Metals',
    engineVersion: '1.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'materials-metals-calibration-1.0.0',
    calibrationVersion: '1.0.0',
    contractVersion: 'IES-020 v1.0 (D20 M1-M15 + G1-G6, deterministic regeneration)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'ies-020-materials/IES-020_FREEZE_MANIFEST.json',
    readinessCertificate: 'program-v1.1-certification (Materials & Metals)',
  },
] as const;

export function isCertifiedEngine(engineId: string): boolean {
  return CERTIFIED_ENGINES.some((e) => e.engineId === engineId);
}

export function getEngineEntry(engineId: string): EngineRegistryEntry | undefined {
  return CERTIFIED_ENGINES.find((e) => e.engineId === engineId);
}

export function getIesForEngine(engineId: string): string | undefined {
  return getEngineEntry(engineId)?.ies;
}

export function getEngineForSector(sectorFamily: string): EngineRegistryEntry | undefined {
  return CERTIFIED_ENGINES.find(
    (e) => e.sectorFamily.toLowerCase() === sectorFamily.toLowerCase(),
  );
}

/**
 * Taxonomy-resolved sectors that are NOT separate engines (prompt §1).
 * Resolution is authority-driven; this helper guards against accidentally
 * creating a new engine for one of these sectors.
 */
export const TAXONOMY_RESOLVED: Readonly<Record<string, string>> = {
  // Prompt §1: IT → IES-015 Technology, Chemicals → IES-014 Industrials, Realty → IES-015 Technology
  // Realty mapping is per prompt directive (even though cross-sector docs list Real Estate separately).
  IT: 'IES-015 Technology (sector.technology)',
  Chemicals: 'IES-014 Industrials (sector.industrials)',
  Realty: 'IES-015 Technology (sector.technology)',
  'Real Estate': 'IES-015 Technology (sector.technology) — prompt-resolved',
};

export function assertNotTaxonomyResolved(requestedSector: string): void {
  const resolved = TAXONOMY_RESOLVED[requestedSector];
  if (resolved) {
    throw new Error(
      `Taxonomy-resolved sector: ${requestedSector} resolves into ${resolved}. ` +
        `Do not create a separate engine — see discovery authority block.`,
    );
  }
}

/**
 * Batch 4 additive v2.0.0 engine registry (8 engines only — Part C §B.2).
 * Initialized strictly as PENDING_VERIFICATION under PA-B4-VER-01 (CRITERIA APPROVED ONLY).
 * Live W11 qualification / ordinary issuer execution remains blocked (liveQualificationAllowed: false).
 */
export const CERTIFIED_ENGINES_V2: readonly EngineRegistryEntryV2[] = [
  {
    engineId: INSURANCE_ENGINE_V2_ID,
    ies: 'IES-007',
    iesTitle: 'Insurance Sector Engine',
    sectorFamily: 'Insurance',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'insurance-calibration-2.0.0',
    calibrationVersion: '2.0.0',
    contractVersion: 'IES-007 v2.0 (PA-B4-NA-05/06)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence'],
    ontologyDimensions: 8,
    freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum',
    readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)',
    verificationStatus: 'PENDING_VERIFICATION',
    verificationGate: 'PA-B4-VER-01',
    frozenBaseline: 'PENDING PA-B4-VER-01',
    liveQualificationAllowed: false,
  },
  {
    engineId: CAPITAL_MARKETS_ENGINE_V2_ID,
    ies: 'IES-008',
    iesTitle: 'Capital Markets Sector Engine',
    sectorFamily: 'Capital Markets',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'capital-markets-calibration-2.0.0',
    calibrationVersion: '2.0.0',
    contractVersion: 'IES-008 v2.0 (PA-B4-NA-02)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence'],
    ontologyDimensions: 8,
    freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum',
    readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)',
    verificationStatus: 'PENDING_VERIFICATION',
    verificationGate: 'PA-B4-VER-01',
    frozenBaseline: 'PENDING PA-B4-VER-01',
    liveQualificationAllowed: false,
  },
  {
    engineId: ENERGY_ENGINE_V2_ID,
    ies: 'IES-011',
    iesTitle: 'Energy Sector Engine',
    sectorFamily: 'Energy',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'energy-calibration-2.0.0',
    calibrationVersion: '2.0.0',
    contractVersion: 'IES-011 v2.0 (PA-B4-NA-03)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum',
    readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)',
    verificationStatus: 'PENDING_VERIFICATION',
    verificationGate: 'PA-B4-VER-01',
    frozenBaseline: 'PENDING PA-B4-VER-01',
    liveQualificationAllowed: false,
  },
  {
    engineId: UTILITIES_ENGINE_V2_ID,
    ies: 'IES-012',
    iesTitle: 'Utilities Sector Engine',
    sectorFamily: 'Utilities',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'utilities-calibration-2.0.0',
    calibrationVersion: '2.0.0',
    contractVersion: 'IES-012 v2.0 (PA-B4-NA-07/08)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum',
    readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)',
    verificationStatus: 'PENDING_VERIFICATION',
    verificationGate: 'PA-B4-VER-01',
    frozenBaseline: 'PENDING PA-B4-VER-01',
    liveQualificationAllowed: false,
  },
  {
    engineId: INDUSTRIALS_ENGINE_V2_ID,
    ies: 'IES-014',
    iesTitle: 'Industrials Sector Engine',
    sectorFamily: 'Industrials',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'industrials-calibration-2.0.0',
    calibrationVersion: '2.0.0',
    contractVersion: 'IES-014 v2.0 (PA-B4-NA-04)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum',
    readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)',
    verificationStatus: 'PENDING_VERIFICATION',
    verificationGate: 'PA-B4-VER-01',
    frozenBaseline: 'PENDING PA-B4-VER-01',
    liveQualificationAllowed: false,
  },
  {
    engineId: TELECOM_ENGINE_V2_ID,
    ies: 'IES-016',
    iesTitle: 'Telecommunications Sector Engine',
    sectorFamily: 'Telecommunications',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'telecommunications-calibration-2.0.0',
    calibrationVersion: '2.0.0',
    contractVersion: 'IES-016 v2.0 (PA-B4-CAL-051)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum',
    readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)',
    verificationStatus: 'PENDING_VERIFICATION',
    verificationGate: 'PA-B4-VER-01',
    frozenBaseline: 'PENDING PA-B4-VER-01',
    liveQualificationAllowed: false,
  },
  {
    engineId: AUTO_ENGINE_V2_ID,
    ies: 'IES-017',
    iesTitle: 'Automobile Sector Engine',
    sectorFamily: 'Automobile',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'automobile-calibration-2.0.0',
    calibrationVersion: '2.0.0',
    contractVersion: 'IES-017 v2.0 (PA-B4-CAL-055 + PA-B4-NA-01)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum',
    readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)',
    verificationStatus: 'PENDING_VERIFICATION',
    verificationGate: 'PA-B4-VER-01',
    frozenBaseline: 'PENDING PA-B4-VER-01',
    liveQualificationAllowed: false,
  },
  {
    engineId: MATERIALS_ENGINE_V2_ID,
    ies: 'IES-020',
    iesTitle: 'Materials & Metals Sector Engine',
    sectorFamily: 'Materials & Metals',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'materials-metals-calibration-2.0.0',
    calibrationVersion: '2.0.0',
    contractVersion: 'IES-020 v2.0 (PA-B4-CAL-059 + PA-B4-NA-10)',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    ontologyDimensions: 8,
    freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum',
    readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)',
    verificationStatus: 'PENDING_VERIFICATION',
    verificationGate: 'PA-B4-VER-01',
    frozenBaseline: 'PENDING PA-B4-VER-01',
    liveQualificationAllowed: false,
  },
] as const;

export function isRegisteredEngineV2(engineId: string): boolean {
  return CERTIFIED_ENGINES_V2.some((e) => e.engineId === engineId);
}

export function getEngineEntryV2(engineId: string): EngineRegistryEntryV2 | undefined {
  return CERTIFIED_ENGINES_V2.find((e) => e.engineId === engineId);
}

export function getEngineForSectorV2(sectorFamily: string): EngineRegistryEntryV2 | undefined {
  return CERTIFIED_ENGINES_V2.find(
    (e) => e.sectorFamily.toLowerCase() === sectorFamily.toLowerCase(),
  );
}

export function getEngineEntryByVersion(
  engineId: string,
  engineVersion: '1.0.0' | '2.0.0' = '1.0.0',
): EngineRegistryEntry | EngineRegistryEntryV2 | undefined {
  if (engineVersion === '2.0.0') return getEngineEntryV2(engineId);
  return getEngineEntry(engineId);
}

/** True ONLY after formal PA-B4-VER-01: PASS promotes an entry to verificationStatus === 'CERTIFIED'. */
export function isCertifiedV2Engine(engineId: string): boolean {
  return getEngineEntryV2(engineId)?.verificationStatus === 'CERTIFIED';
}

export type MixedVersionMode = 'V1_ONLY' | 'BATCH4_V2_MIXED';

/**
 * Static pre-declared mixed-version profile selector (Amended Choice 5a — C-REG-V2-SCOPE).
 * Verification/test-harness scope ONLY; never enables live W11 qualification or ordinary issuer execution.
 */
export function resolveMixedEngineProfile(
  engineId: string,
  mode: MixedVersionMode = 'V1_ONLY',
): { readonly entry: EngineRegistryEntry | EngineRegistryEntryV2; readonly targetApiVersion: '1.0' | '2.0' } | undefined {
  if (mode === 'BATCH4_V2_MIXED') {
    const v2 = getEngineEntryV2(engineId);
    if (v2) return { entry: v2, targetApiVersion: '2.0' };
  }
  const v1 = getEngineEntry(engineId);
  if (v1) return { entry: v1, targetApiVersion: '1.0' };
  return undefined;
}
