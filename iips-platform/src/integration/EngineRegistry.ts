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
  readonly verificationGate: 'PA-B4-VER-01' | 'PA-B4-QUAL-01';
  readonly frozenBaseline: string;
  readonly liveQualificationAllowed: boolean;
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
 * PA-B4-QUAL-01 (2026-12-24) promotes the three Batch-4 row engines — sector.telecom (PA-B4-CAL-051),
 * sector.auto (PA-B4-CAL-055) and sector.materials (PA-B4-CAL-059 + PA-B4-NA-10) — to CERTIFIED with
 * liveQualificationAllowed: true; the other five entries stay PENDING_VERIFICATION / false.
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
    freezeManifest: 'PA-B4-QUAL-01 PASS (2026-12-24) — Batch 4 v2.0.0 addendum (PA-B4-VER-01 PASS 2026-12-04)',
    readinessCertificate: 'PA-B4-QUAL-01 PASS (2026-12-24; NP-12 N4 full-history + v2 suites under PA-B4-VER-01)',
    verificationStatus: 'CERTIFIED',
    verificationGate: 'PA-B4-QUAL-01',
    frozenBaseline: 'IES-016 v2.0.0 — PA-B4-QUAL-01 PASS (2026-12-24)',
    liveQualificationAllowed: true,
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
    freezeManifest: 'PA-B4-QUAL-01 PASS (2026-12-24) — Batch 4 v2.0.0 addendum (PA-B4-VER-01 PASS 2026-12-04)',
    readinessCertificate: 'PA-B4-QUAL-01 PASS (2026-12-24; NP-12 N4 full-history + v2 suites under PA-B4-VER-01)',
    verificationStatus: 'CERTIFIED',
    verificationGate: 'PA-B4-QUAL-01',
    frozenBaseline: 'IES-017 v2.0.0 — PA-B4-QUAL-01 PASS (2026-12-24)',
    liveQualificationAllowed: true,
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
    freezeManifest: 'PA-B4-QUAL-01 PASS (2026-12-24) — Batch 4 v2.0.0 addendum (PA-B4-VER-01 PASS 2026-12-04)',
    readinessCertificate: 'PA-B4-QUAL-01 PASS (2026-12-24; NP-12 N4 full-history + v2 suites under PA-B4-VER-01)',
    verificationStatus: 'CERTIFIED',
    verificationGate: 'PA-B4-QUAL-01',
    frozenBaseline: 'IES-020 v2.0.0 — PA-B4-QUAL-01 PASS (2026-12-24)',
    liveQualificationAllowed: true,
  },
] as const;

/**
 * `W11-DL` / `D-2` — `PA-W11-A13-V3-MANIFEST` Revision 3 registry event.
 *
 * These entries make the `v3.0.0` engines **nameable**. They do not make them
 * certified, verified, qualified or routable. Every entry carries
 * `verificationStatus: 'PENDING_VERIFICATION'` until `PA-W11-VER-01` passes and a
 * subsequent PA act promotes it; `certified` is not a field this registry may set to
 * `true` on the strength of an acceptance suite.
 *
 * `CERTIFIED_ENGINES_V3` is deliberately NOT a claim that the engines are certified —
 * the name is fixed by `W-R2`'s requirement text, and the posture is carried by the
 * per-entry fields, which `w11-de-check` asserts on every entry.
 *
 * Wave 3 (order 5–8: Insurance `IES-007`, Utilities `IES-012`, Capital Markets
 * `IES-008`, Energy `IES-011`) — clean G-3 `v3` engines whose scorer/calibration
 * pairs were built and pinned in A13 Manifest Revision 14. Enrolled here under
 * `PA-W11-VER-01` at `PENDING_VERIFICATION` with `liveQualificationAllowed: false`
 * and `routingEligible: false`; `v2` promotion is skipped for these four. The remaining
 * gate work is the `E-06`/`EV-2`/`EV-3` real-filing corpus per engine (see
 * `iips-platform/qualification/wave3-e06-corpus-spec.json`); no entry moves above
 * `PENDING_VERIFICATION` until that corpus is frozen and verified.
 *
 * `G-3.Materials` (`IES-020`, 2026-12-22) — enrolled after `PA-W11-SCORE-08` removed `MM-007` and fixed
 * the generation's score instrument. Same posture as the Wave-3 admissions: `PENDING_VERIFICATION`, not
 * live-qualifiable, not routable, and dispatched only on an explicit `apiVersion '3.0'` request.
 *
 * `Lean v3.0.0 certification` (owner decision, 2026-12-24) — the `PA-W11-VER-01` "subsequent PA act"
 * for the five scoring AMBER rows whose corrected readings sat in verified-but-unpromoted generations:
 * `sector.hospitality` (`HM-011`/`HM-012`; thresholds confirmed as-is, `Q7`/`Q2`/`Q3` unchanged),
 * `sector.healthcare` (`HC-007`/`HC-012`; subsector/`NOT_APPLICABLE` rules confirmed as-is) and
 * `sector.consumer` (`CM-010-fcf-yield`; ladder confirmed as-is). Both flags flip to `true` on those
 * three entries only. `verificationStatus` stays `VERIFIED` — `CERTIFIED` is the PA-B4-QUAL-01 v2
 * vocabulary and is not claimed here. No manifest-rev25-pinned engine or calibration file, no acceptance
 * evidence, no gate revision and no v1.0.0 byte changed.
 *
 * Successive flag-only promotions then brought every remaining entry to the same posture:
 * Technology (SS16.685), Materials (SS16.686), Auto (SS16.687), Capital Markets (SS16.689),
 * Energy (SS16.690), Insurance (SS16.691), Utilities (SS16.692), Telecom (SS16.693) and
 * Industrials (SS16.694, via PR #1008). All thirteen `CERTIFIED_ENGINES_V3` entries — the
 * twelve `PA-W11-VER-01` sectors and `sector.banking` (`OWNER_LOCKED_V3`) — are therefore
 * `VERIFIED` with `liveQualificationAllowed: true` and `routingEligible: true`; no entry
 * keeps either flag false.
 */
export interface EngineRegistryEntryV3 extends EngineRegistryEntry {
  readonly engineVersion: '3.0.0';
  readonly calibrationVersion: '3.0.0' | '3.1.0';
  readonly verificationStatus: EngineV2VerificationStatus;
  readonly verificationGate: 'PA-W11-VER-01' | 'OWNER_LOCKED_V3';
  readonly frozenBaseline: string;
  readonly liveQualificationAllowed: boolean;
  /** `W-R5` opt-in routing, gated per entry. True on all thirteen entries following the successive
   *  flag-only promotions (lean v3.0.0 certification of 2026-12-24 first, then SS16.685–SS16.694);
   *  kept per entry so any future revocation is a single-entry flag change. */
  readonly routingEligible: boolean;
}

export const CERTIFIED_ENGINES_V3: readonly EngineRegistryEntryV3[] = [
  {
    engineId: 'sector.banking', ies: 'IES-006', iesTitle: 'Banking Sector Engine', sectorFamily: 'Banking',
    engineVersion: '3.0.0', secVersion: '1.0', semcVersion: '1.0',
    calibrationProfile: 'OWNER_LOCKED_V3', calibrationVersion: '3.0.0',
    contractVersion: 'Banking V3 owner-locked composite', capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8, freezeManifest: 'Owner-authorized engineering calibration; not a formal freeze manifest',
    readinessCertificate: 'Owner-locked, previously unverified engineering calibration; not independent validation or formal certification',
    verificationStatus: 'VERIFIED', verificationGate: 'OWNER_LOCKED_V3',
    frozenBaseline: 'Owner-locked V3; frozen V1 remains separate', liveQualificationAllowed: true, routingEligible: true,
  },
  {
    engineId: 'sector.hospitality',
    ies: 'IES-010',
    iesTitle: 'Hospitality Sector Engine',
    sectorFamily: 'Hospitality',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'hospitality-calibration-3.1.0',
    calibrationVersion: '3.1.0',
    contractVersion: 'IES-010 v3.0 (PA-W11-VER-02 / PA-W11-A13-V3-MANIFEST Rev 14)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 14 — PA-W11-VER-01 VERIFIED (VR v4)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR v4 8f98a777…; LIM-RD02-HM010 carried; see verification-record-hospitality-2026-12-17-v4.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-010 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR v4)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.consumer',
    ies: 'IES-013',
    iesTitle: 'Consumer Sector Engine',
    sectorFamily: 'Consumer',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'consumer-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-013 v3.0 (PA-W11-DW-01 / PA-W11-A13-V3-MANIFEST Rev 14)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 14 — PA-W11-VER-01 VERIFIED (VR v2)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR v2; LIM-V08-COHORT, LIM-V09-SINGLE-SIDED, LIM-V10-REALSOURCE, LIM-W10-CONSUMER-04, LIM-V13-CANDIDATE-ERA carried; see verification-record-consumer-2026-12-20-v2.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-013 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR v2)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.healthcare',
    ies: 'IES-009',
    iesTitle: 'Healthcare Sector Engine',
    sectorFamily: 'Healthcare',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'healthcare-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-009 v3.0 (PA-W11-VER-01 / PA-W11-A13-V3-MANIFEST Rev 14)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 14 — PA-W11-VER-01 VERIFIED (VR healthcare-2026-12-21)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR healthcare-2026-12-21; HC-R1 bound 90 / HC-R2 bound 25 carried; see verification-record-healthcare-2026-12-21.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-009 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR healthcare-2026-12-21)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.insurance',
    ies: 'IES-007',
    iesTitle: 'Insurance Sector Engine',
    sectorFamily: 'Insurance',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'insurance-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-007 v3.0 (PA-W11-SCORE-07 IM-007 / PA-W11-A13-V3-MANIFEST Rev 15)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 15 — PA-W11-VER-01 VERIFIED (VR insurance-2026-12-22)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR insurance-2026-12-22; IN-R1 bound 0, IN-R2 bound 5.4, IN-R3 bound 13.5, IN-R4 bound 7.6 carried; LIC/ICICIGI 8-observation set, dataset aa3cedcd…; see verification-record-insurance-2026-12-22.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-007 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR insurance-2026-12-22)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.utilities',
    ies: 'IES-012',
    iesTitle: 'Utilities Sector Engine',
    sectorFamily: 'Utilities',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'utilities-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-012 v3.0 (PA-W11-SCORE-04 UM-PE-RATIO / PA-W11-A13-V3-MANIFEST Rev 16)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 16 — PA-W11-VER-01 VERIFIED (VR utilities-2026-12-22)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR utilities-2026-12-22; UT-R1 bound 4.6, UT-R2 bound 7.7, UT-R3 bound 4.5, UT-R4 bound 8.3, UT-R5 bound 3.3 carried; TOR/CES/JSW 12-observation set, dataset ecb66d06…; see verification-record-utilities-2026-12-22.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-012 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR utilities-2026-12-22)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.capital-markets',
    ies: 'IES-008',
    iesTitle: 'Capital Markets Sector Engine',
    sectorFamily: 'Capital Markets',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'capital-markets-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-008 v3.0 (PA-W11-SCORE-02 CM-001 / PA-W11-A13-V3-MANIFEST Rev 14)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 14 — PA-W11-VER-01 VERIFIED (VR capital-markets-2026-12-22)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR capital-markets-2026-12-22; CMK-R1 bound 3.0 carried; LIM-V09-SINGLE-SIDED bound 1 carried; see verification-record-capital-markets-2026-12-22.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-008 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR capital-markets-2026-12-22)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.energy',
    ies: 'IES-011',
    iesTitle: 'Energy Sector Engine',
    sectorFamily: 'Energy',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'energy-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-011 v3.0 (PA-W11-SCORE-05 EM-ROCE/EM-EV-EBITDA + PA-PH-A-03 EM-FCF-YIELD / PA-W11-A13-V3-MANIFEST Rev 14)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 14 — PA-W11-VER-01 VERIFIED (VR energy-2026-12-22)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR energy-2026-12-22; EN-R1 bound 5.3 carried; LIM-V09-SINGLE-SIDED bound 1 carried; see verification-record-energy-2026-12-22.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-011 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR energy-2026-12-22)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.materials',
    ies: 'IES-020',
    iesTitle: 'Materials & Metals Sector Engine',
    sectorFamily: 'Materials & Metals',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'materials-metals-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-020 v3.0 (PHASEA-IMPL-G3-MATERIALS-V3 MM-004/MM-008 + PA-W11-SCORE-08 / PA-W11-A13-V3-MANIFEST Rev 17)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 22 — PA-W11-VER-01 VERIFIED (VR materials-2026-12-23)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED (VR materials-2026-12-23; see verification-record-materials-2026-12-23.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-020 v3.0.0 — PA-W11-VER-01 VERIFIED (VR materials-2026-12-23)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.auto',
    ies: 'IES-017',
    iesTitle: 'Automobile Sector Engine',
    sectorFamily: 'Automobile',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'automobile-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-017 v3.0 (G-3.Auto + PA-W11-SCORE-09 / PA-W11-A13-V3-MANIFEST Rev 18)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 18 — PA-W11-VER-01 VERIFIED (VR auto-2026-12-23)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR auto-2026-12-23; carmakers only — supplier scoring is unverified; see verification-record-auto-2026-12-23.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-017 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR auto-2026-12-23)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.telecom',
    ies: 'IES-016',
    iesTitle: 'Telecommunications Sector Engine',
    sectorFamily: 'Telecommunications',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'telecommunications-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-016 v3.0.0 (local build 2026-12-23: TL-002 millions bands, TL-006 DERIVED 40/60/75/90, TL-007 removed, TL-005 51-A carry-forward)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-VER-01 Gate Revision 16 — sector.telecom E-06 entered (dataset 96493662...)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR telecom-2026-12-23 1b32e53c...; TL-001 bound 4.8, TL-004 bound 2.2, coverage bound 0 carried; see verification-record-telecom-2026-12-23.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-016 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR telecom-2026-12-23)',

    liveQualificationAllowed: true,
    routingEligible: true,
  },
  /* Wave 4 Order 9 (2026-12-23, Rev 2 D1 flip) — IES-014 v3.0.0 generation clone of
   * v2.0.0 (PA-B4-NA-04 methodology identical; calibration body deep-equal to
   * industrials-calibration-2.0.0). Enrolled PENDING_VERIFICATION under
   * PA-W11-VER-01; gate enrolment + A13 Rev 19 promotion are held (Phase 2V C6).
   * Same posture as the Materials admission: nameable, not live-qualifiable,
   * not routable, dispatched only on an explicit apiVersion '3.0' request. */
  {
    engineId: 'sector.industrials',
    ies: 'IES-014',
    iesTitle: 'Industrials Sector Engine',
    sectorFamily: 'Industrials',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'industrials-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-014 v3.0.0 (Wave 4 Order 9 Rev 2 D1: generation clone of v2.0.0 PA-B4-NA-04; bands/weights/leverageAlerts identical)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-A13-V3-MANIFEST Revision 24 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR industrials-2026-12-24)',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR industrials-2026-12-24; see verification-record-industrials-2026-12-24.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-014 v3.0.0 — PA-W11-VER-01 VERIFIED WITH LIMITATIONS (VR industrials-2026-12-24)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
  {
    engineId: 'sector.technology',
    ies: 'IES-015',
    iesTitle: 'Technology Sector Engine',
    sectorFamily: 'Technology',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
    calibrationProfile: 'technology-calibration-3.0.0',
    calibrationVersion: '3.0.0',
    contractVersion: 'IES-015 v3.0.0 (IT services only; no archetype multiplier; TM-006, TM-007 and TM-009 left out)',
    capabilities: ['metrics', 'scoring', 'calibration'],
    ontologyDimensions: 8,
    freezeManifest: 'PA-W11-VER-01 Gate Revision 21 — sector.technology E-06 entered, 12 IT services company-years',
    readinessCertificate: 'PA-W11-VER-01 VERIFIED (VR technology-2026-12-23; see verification-record-technology-2026-12-23.json)',
    verificationStatus: 'VERIFIED',
    verificationGate: 'PA-W11-VER-01',
    frozenBaseline: 'IES-015 v3.0.0 — PA-W11-VER-01 VERIFIED (VR technology-2026-12-23)',
    liveQualificationAllowed: true,
    routingEligible: true,
  },
] as const;

export function isRegisteredEngineV3(engineId: string): boolean {
  return CERTIFIED_ENGINES_V3.some((e) => e.engineId === engineId);
}

export function getEngineEntryV3(engineId: string): EngineRegistryEntryV3 | undefined {
  return CERTIFIED_ENGINES_V3.find((e) => e.engineId === engineId);
}

export function getEngineForSectorV3(sectorFamily: string): EngineRegistryEntryV3 | undefined {
  return CERTIFIED_ENGINES_V3.find(
    (e) => e.sectorFamily.toLowerCase() === sectorFamily.toLowerCase(),
  );
}

/** `true` ONLY when a `v3.0.0` entry has been promoted to `CERTIFIED` by a PA act. Never true today. */
export function isCertifiedV3Engine(engineId: string): boolean {
  return getEngineEntryV3(engineId)?.verificationStatus === 'CERTIFIED';
}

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

/**
 * Version-explicit entry lookup.
 *
 * `W11-DL` / `D-1` — an unrecognised engine version **throws**. It must never fall
 * through to a different version's entry: `PA-W11-VER-01` §8 rule 4 prohibits the
 * silent `v3 -> v1` downgrade ("a quieter answer from `v1` is a silent downgrade"),
 * and before `D-1` this function answered *any* unrecognised version with the
 * `v1.0.0` entry. A caller that asks for a version the registry does not hold gets
 * a refusal, never a substitute.
 */
export function getEngineEntryByVersion(
  engineId: string,
  engineVersion: '1.0.0' | '2.0.0' | '3.0.0' = '1.0.0',
): EngineRegistryEntry | EngineRegistryEntryV2 | EngineRegistryEntryV3 | undefined {
  // Resolve the requested version first; never substitute.
  if (engineVersion === '3.0.0') return getEngineEntryV3(engineId);
  if (engineVersion === '2.0.0') return getEngineEntryV2(engineId);
  if (engineVersion === '1.0.0') return getEngineEntry(engineId);
  // Unreachable through the type union; reachable from untyped callers, which is
  // exactly the case this guard exists for.
  throw new Error(`unrecognised engine version: ${String(engineVersion)}`);
}

/** True ONLY after formal PA-B4-QUAL-01 (2026-12-24) promotes an entry to verificationStatus === 'CERTIFIED'. */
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

/** Phase 3 review-only registry; intentionally separate from routable engine discovery. */
export {
  V3_PROVISIONAL_CERTIFICATION_REGISTRY,
  getV3ProvisionalCertification,
} from './V3ProvisionalCertificationRegistry';
export type { V3ProvisionalCertificationRecord } from './V3ProvisionalCertificationRegistry';
