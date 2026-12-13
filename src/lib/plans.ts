import type { PlanTier } from "@prisma/client";

export interface PlanEntitlements {
  tier: PlanTier;
  name: string;
  description: string;
  monthlyPriceUsd: number;
  monthlyPriceInrPaise: number;
  monthlyTranscriptionMinutes: number;
  monthlyExports: number;
  maxProjects: number;
  maxStorageBytes: number;
  maxFileSizeBytes: number;
  maxVideoDurationSeconds: number;
  maxExportResolution: "720p" | "1080p" | "original";
  allowAllPresets: boolean;
  watermarkRequired: boolean;
  priorityQueue: boolean;
  features: string[];
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

export const PLAN_CATALOG: Record<PlanTier, PlanEntitlements> = {
  FREE: {
    tier: "FREE",
    name: "Starter",
    description: "Try AI captions on short-form videos.",
    monthlyPriceUsd: 0,
    monthlyPriceInrPaise: 0,
    monthlyTranscriptionMinutes: 3,
    monthlyExports: 3,
    maxProjects: 10,
    maxStorageBytes: 2 * GB,
    maxFileSizeBytes: 250 * MB,
    maxVideoDurationSeconds: 180,
    maxExportResolution: "720p",
    allowAllPresets: false,
    watermarkRequired: true,
    priorityQueue: false,
    features: [
      "3 transcription minutes / month",
      "3 video exports / month",
      "Videos up to 3 minutes each",
      "250 MB per upload / 2 GB storage / 10 projects",
      "Up to 720p MP4 export",
      "6 starter caption presets",
      "SRT, VTT & ASS subtitle export",
      "Subtle CapGen watermark on MP4",
    ],
  },
  PRO: {
    tier: "PRO",
    name: "Creator Pro",
    description: "For creators, podcasters, and growing channels.",
    monthlyPriceUsd: 19,
    monthlyPriceInrPaise: 159900,
    monthlyTranscriptionMinutes: 180,
    monthlyExports: 60,
    maxProjects: 150,
    maxStorageBytes: 50 * GB,
    maxFileSizeBytes: 2 * GB,
    maxVideoDurationSeconds: 1800,
    maxExportResolution: "original",
    allowAllPresets: true,
    watermarkRequired: false,
    priorityQueue: true,
    features: [
      "180 transcription minutes / month",
      "60 video exports / month",
      "Videos up to 30 minutes each",
      "2 GB per upload / 50 GB storage / 150 projects",
      "1080p & Original resolution export",
      "All 20 animated caption presets",
      "No watermark",
      "Priority rendering queue",
    ],
  },
  AGENCY: {
    tier: "AGENCY",
    name: "Studio & Agency",
    description: "High-volume captioning for teams and agencies.",
    monthlyPriceUsd: 69,
    monthlyPriceInrPaise: 579900,
    monthlyTranscriptionMinutes: 900,
    monthlyExports: 300,
    maxProjects: 1000,
    maxStorageBytes: 250 * GB,
    maxFileSizeBytes: 5 * GB,
    maxVideoDurationSeconds: 7200,
    maxExportResolution: "original",
    allowAllPresets: true,
    watermarkRequired: false,
    priorityQueue: true,
    features: [
      "900 transcription minutes / month",
      "300 video exports / month",
      "Videos up to 2 hours each",
      "5 GB per upload / 250 GB storage / 1,000 projects",
      "4K / Original resolution export",
      "All 20 presets & custom styling",
      "No watermark",
      "Highest queue priority",
    ],
  },
};

export function getPlanEntitlements(tier: PlanTier): PlanEntitlements {
  return PLAN_CATALOG[tier] ?? PLAN_CATALOG.FREE;
}

export function getCurrentPeriodKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function canExportResolution(
  tier: PlanTier,
  requested: "720p" | "1080p" | "original"
): boolean {
  const max = getPlanEntitlements(tier).maxExportResolution;
  const rank = { "720p": 1, "1080p": 2, original: 3 };
  return rank[requested] <= rank[max];
}
