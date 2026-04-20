#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { randomUUID } from "node:crypto";
import express from "express";
import { z } from "zod";

// ============================================================================
// Farmers Insurance Auto Quote MCP Server
// Demo server — uses realistic mock pricing logic, not real underwriting data
// Supports both stdio (default) and HTTP/SSE (--http flag or PORT env var)
// ============================================================================

// ---------------------------------------------------------------------------
// Mock data: vehicle catalog
// ---------------------------------------------------------------------------

const VEHICLE_CATALOG: Record<string, { models: Record<string, { years: number[]; baseValue: number }> }> = {
  Toyota: {
    models: {
      Camry: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 28000 },
      Corolla: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 23000 },
      RAV4: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 32000 },
      Highlander: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 40000 },
      Tacoma: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 35000 },
    },
  },
  Honda: {
    models: {
      Civic: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 25000 },
      Accord: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 30000 },
      "CR-V": { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 33000 },
      Pilot: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 42000 },
    },
  },
  Ford: {
    models: {
      "F-150": { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 45000 },
      Mustang: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 38000 },
      Explorer: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 40000 },
      Escape: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 32000 },
      Bronco: { years: [2021, 2022, 2023, 2024, 2025], baseValue: 38000 },
    },
  },
  Chevrolet: {
    models: {
      Silverado: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 44000 },
      Equinox: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 30000 },
      Malibu: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 26000 },
      Tahoe: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 58000 },
    },
  },
  Tesla: {
    models: {
      "Model 3": { years: [2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 42000 },
      "Model Y": { years: [2020, 2021, 2022, 2023, 2024, 2025], baseValue: 48000 },
      "Model S": { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 80000 },
      "Model X": { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 90000 },
    },
  },
  BMW: {
    models: {
      "3 Series": { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 45000 },
      "5 Series": { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 56000 },
      X3: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 48000 },
      X5: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 65000 },
    },
  },
  "Mercedes-Benz": {
    models: {
      "C-Class": { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 46000 },
      "E-Class": { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 58000 },
      GLC: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 48000 },
      GLE: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 62000 },
    },
  },
  Subaru: {
    models: {
      Outback: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 34000 },
      Forester: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 33000 },
      Crosstrek: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 30000 },
      WRX: { years: [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], baseValue: 32000 },
    },
  },
};

// ---------------------------------------------------------------------------
// Coverage definitions
// ---------------------------------------------------------------------------

interface CoverageDetail {
  name: string;
  description: string;
  included_in: string[];
  typical_limit: string;
}

const COVERAGE_OPTIONS: CoverageDetail[] = [
  {
    name: "Bodily Injury Liability",
    description: "Covers costs if you injure someone in an accident you cause. Pays for medical bills, lost wages, and legal fees.",
    included_in: ["basic", "standard", "premium"],
    typical_limit: "$50,000/$100,000 (basic) to $250,000/$500,000 (premium)",
  },
  {
    name: "Property Damage Liability",
    description: "Covers damage you cause to another person's property (vehicles, buildings, fences, etc.).",
    included_in: ["basic", "standard", "premium"],
    typical_limit: "$25,000 (basic) to $100,000 (premium)",
  },
  {
    name: "Collision Coverage",
    description: "Pays to repair or replace your vehicle after an accident, regardless of who is at fault.",
    included_in: ["standard", "premium"],
    typical_limit: "Actual cash value minus deductible",
  },
  {
    name: "Comprehensive Coverage",
    description: "Covers non-collision damage: theft, vandalism, natural disasters, falling objects, animal strikes.",
    included_in: ["standard", "premium"],
    typical_limit: "Actual cash value minus deductible",
  },
  {
    name: "Uninsured/Underinsured Motorist",
    description: "Protects you if hit by a driver with no insurance or insufficient coverage.",
    included_in: ["standard", "premium"],
    typical_limit: "$50,000/$100,000 (standard) to $250,000/$500,000 (premium)",
  },
  {
    name: "Medical Payments (MedPay)",
    description: "Covers medical expenses for you and your passengers, regardless of fault.",
    included_in: ["standard", "premium"],
    typical_limit: "$5,000 (standard) to $25,000 (premium)",
  },
  {
    name: "Rental Car Reimbursement",
    description: "Pays for a rental car while your vehicle is being repaired after a covered claim.",
    included_in: ["premium"],
    typical_limit: "Up to $50/day, 30-day maximum",
  },
  {
    name: "Roadside Assistance",
    description: "24/7 emergency roadside help: towing, flat tire, jump start, lockout, fuel delivery.",
    included_in: ["premium"],
    typical_limit: "Up to $100 per incident",
  },
  {
    name: "Gap Coverage",
    description: "If your car is totaled, covers the difference between what you owe and the car's actual cash value.",
    included_in: ["premium"],
    typical_limit: "Difference between loan balance and ACV",
  },
  {
    name: "New Car Replacement",
    description: "If your new car (within first 2 model years) is totaled, pays for a brand-new replacement of same make/model.",
    included_in: ["premium"],
    typical_limit: "Full MSRP of equivalent new vehicle",
  },
];

// ---------------------------------------------------------------------------
// Zip code → region/rate factor (simplified mock)
// ---------------------------------------------------------------------------

function getRegionFactor(zipCode: string): { factor: number; region: string } {
  const prefix = parseInt(zipCode.substring(0, 3), 10);
  // High-cost urban areas
  if (prefix >= 100 && prefix <= 119) return { factor: 1.35, region: "New York Metro" };
  if (prefix >= 900 && prefix <= 908) return { factor: 1.30, region: "Los Angeles Metro" };
  if (prefix >= 331 && prefix <= 339) return { factor: 1.25, region: "South Florida" };
  if (prefix >= 600 && prefix <= 608) return { factor: 1.20, region: "Chicago Metro" };
  if (prefix >= 770 && prefix <= 775) return { factor: 1.15, region: "Houston Metro" };
  if (prefix >= 480 && prefix <= 489) return { factor: 1.20, region: "Detroit Metro" };
  // Moderate-cost suburban/mid-size areas
  if (prefix >= 200 && prefix <= 219) return { factor: 1.10, region: "Washington DC Metro" };
  if (prefix >= 300 && prefix <= 319) return { factor: 1.05, region: "Atlanta Metro" };
  if (prefix >= 750 && prefix <= 769) return { factor: 1.05, region: "Dallas-Fort Worth" };
  if (prefix >= 850 && prefix <= 859) return { factor: 1.00, region: "Phoenix Metro" };
  if (prefix >= 980 && prefix <= 986) return { factor: 1.05, region: "Seattle Metro" };
  // Lower-cost rural areas
  if (prefix >= 570 && prefix <= 577) return { factor: 0.85, region: "Rural South Dakota" };
  if (prefix >= 580 && prefix <= 588) return { factor: 0.85, region: "Rural North Dakota" };
  if (prefix >= 820 && prefix <= 831) return { factor: 0.90, region: "Wyoming" };
  if (prefix >= 40 && prefix <= 49) return { factor: 0.90, region: "Maine" };
  // Default moderate
  return { factor: 1.00, region: "Standard" };
}

// ---------------------------------------------------------------------------
// Pricing engine (mock but realistic)
// ---------------------------------------------------------------------------

interface QuoteInput {
  first_name: string;
  last_name: string;
  date_of_birth: string; // YYYY-MM-DD
  gender: string;
  marital_status: string;
  zip_code: string;
  years_licensed: number;
  driving_record: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  annual_mileage: number;
  vehicle_usage: string;
  ownership_status: string;
  coverage_level: string;
  deductible: number;
}

interface QuoteResult {
  quote_number: string;
  policyholder: string;
  vehicle: string;
  region: string;
  coverage_level: string;
  deductible: number;
  six_month_premium: number;
  monthly_payment: number;
  annual_premium: number;
  coverages_included: string[];
  discounts_applied: string[];
  surcharges_applied: string[];
  premium_breakdown: Record<string, number>;
  effective_date: string;
  expiration_date: string;
}

function calculateAge(dob: string): number {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

function generateQuoteNumber(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "FI-AQ-";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function calculateQuote(input: QuoteInput): QuoteResult {
  const age = calculateAge(input.date_of_birth);
  const discounts: string[] = [];
  const surcharges: string[] = [];
  const breakdown: Record<string, number> = {};

  // --- Base rate (6-month) ---
  let baseRate = 480;
  breakdown["Base Rate"] = baseRate;

  // --- Age factor ---
  let ageFactor = 1.0;
  if (age < 21) {
    ageFactor = 1.65;
    surcharges.push("Young driver surcharge (+65%)");
  } else if (age < 25) {
    ageFactor = 1.35;
    surcharges.push("Under-25 surcharge (+35%)");
  } else if (age >= 25 && age <= 30) {
    ageFactor = 1.10;
  } else if (age >= 31 && age <= 65) {
    ageFactor = 1.00;
    if (age >= 35 && age <= 60) {
      ageFactor = 0.95;
      discounts.push("Preferred age bracket discount (-5%)");
    }
  } else if (age > 65 && age <= 75) {
    ageFactor = 1.10;
  } else {
    ageFactor = 1.25;
    surcharges.push("Senior driver surcharge (+25%)");
  }

  // --- Vehicle value factor ---
  const vehicleInfo = VEHICLE_CATALOG[input.vehicle_make]?.models[input.vehicle_model];
  const vehicleValue = vehicleInfo ? vehicleInfo.baseValue * (1 - (2025 - input.vehicle_year) * 0.08) : 30000;
  const clampedValue = Math.max(vehicleValue, 5000);
  const vehicleFactor = 0.7 + (clampedValue / 100000) * 0.8;
  breakdown["Vehicle Value Factor"] = Math.round(baseRate * (vehicleFactor - 1));

  // --- Driving record ---
  let recordFactor = 1.0;
  switch (input.driving_record) {
    case "clean":
      recordFactor = 0.85;
      discounts.push("Clean driving record discount (-15%)");
      break;
    case "minor_violations":
      recordFactor = 1.15;
      surcharges.push("Minor violations surcharge (+15%)");
      break;
    case "major_violations":
      recordFactor = 1.45;
      surcharges.push("Major violations surcharge (+45%)");
      break;
    case "at_fault_accident":
      recordFactor = 1.55;
      surcharges.push("At-fault accident surcharge (+55%)");
      break;
  }

  // --- Coverage level ---
  let coverageFactor = 1.0;
  switch (input.coverage_level) {
    case "basic":
      coverageFactor = 0.70;
      break;
    case "standard":
      coverageFactor = 1.0;
      break;
    case "premium":
      coverageFactor = 1.40;
      break;
  }
  breakdown["Coverage Level Adjustment"] = Math.round(baseRate * (coverageFactor - 1));

  // --- Deductible factor ---
  let deductibleFactor = 1.0;
  if (input.deductible >= 2000) {
    deductibleFactor = 0.82;
    discounts.push("High deductible discount (-18%)");
  } else if (input.deductible >= 1000) {
    deductibleFactor = 0.90;
    discounts.push("$1,000 deductible discount (-10%)");
  } else if (input.deductible <= 250) {
    deductibleFactor = 1.12;
    surcharges.push("Low deductible surcharge (+12%)");
  }

  // --- Mileage factor ---
  let mileageFactor = 1.0;
  if (input.annual_mileage <= 5000) {
    mileageFactor = 0.90;
    discounts.push("Low mileage discount (-10%)");
  } else if (input.annual_mileage <= 8000) {
    mileageFactor = 0.95;
    discounts.push("Below-average mileage discount (-5%)");
  } else if (input.annual_mileage > 15000 && input.annual_mileage <= 25000) {
    mileageFactor = 1.10;
    surcharges.push("High mileage surcharge (+10%)");
  } else if (input.annual_mileage > 25000) {
    mileageFactor = 1.20;
    surcharges.push("Very high mileage surcharge (+20%)");
  }

  // --- Usage factor ---
  let usageFactor = 1.0;
  if (input.vehicle_usage === "pleasure") {
    usageFactor = 0.92;
    discounts.push("Pleasure-use discount (-8%)");
  } else if (input.vehicle_usage === "business") {
    usageFactor = 1.15;
    surcharges.push("Business-use surcharge (+15%)");
  }

  // --- Marital status ---
  let maritalFactor = 1.0;
  if (input.marital_status === "married") {
    maritalFactor = 0.94;
    discounts.push("Married driver discount (-6%)");
  }

  // --- Region ---
  const { factor: regionFactor, region } = getRegionFactor(input.zip_code);
  if (regionFactor > 1.1) {
    surcharges.push(`High-risk region: ${region} (+${Math.round((regionFactor - 1) * 100)}%)`);
  } else if (regionFactor < 0.95) {
    discounts.push(`Low-risk region: ${region} (-${Math.round((1 - regionFactor) * 100)}%)`);
  }
  breakdown["Regional Adjustment"] = Math.round(baseRate * (regionFactor - 1));

  // --- Years licensed ---
  let experienceFactor = 1.0;
  if (input.years_licensed < 2) {
    experienceFactor = 1.30;
    surcharges.push("New driver surcharge (+30%)");
  } else if (input.years_licensed < 5) {
    experienceFactor = 1.10;
  } else if (input.years_licensed >= 10) {
    experienceFactor = 0.95;
    discounts.push("Experienced driver discount (-5%)");
  }

  // --- Multi-policy teaser (always included in demo) ---
  discounts.push("Multi-policy bundle available (save up to 15% — ask your agent)");

  // --- Compute final premium ---
  const sixMonthPremium = Math.round(
    baseRate *
    ageFactor *
    vehicleFactor *
    recordFactor *
    coverageFactor *
    deductibleFactor *
    mileageFactor *
    usageFactor *
    maritalFactor *
    regionFactor *
    experienceFactor
  );

  const monthlyPayment = Math.round((sixMonthPremium / 6) * 1.03); // small installment fee
  const annualPremium = sixMonthPremium * 2;

  // --- Coverages included ---
  const coveragesIncluded = COVERAGE_OPTIONS
    .filter((c) => c.included_in.includes(input.coverage_level))
    .map((c) => c.name);

  // --- Dates ---
  const today = new Date();
  const effective = new Date(today);
  effective.setDate(effective.getDate() + 7); // 1 week from now
  const expiration = new Date(effective);
  expiration.setMonth(expiration.getMonth() + 6);

  return {
    quote_number: generateQuoteNumber(),
    policyholder: `${input.first_name} ${input.last_name}`,
    vehicle: `${input.vehicle_year} ${input.vehicle_make} ${input.vehicle_model}`,
    region,
    coverage_level: input.coverage_level.charAt(0).toUpperCase() + input.coverage_level.slice(1),
    deductible: input.deductible,
    six_month_premium: sixMonthPremium,
    monthly_payment: monthlyPayment,
    annual_premium: annualPremium,
    coverages_included: coveragesIncluded,
    discounts_applied: discounts,
    surcharges_applied: surcharges,
    premium_breakdown: breakdown,
    effective_date: effective.toISOString().split("T")[0],
    expiration_date: expiration.toISOString().split("T")[0],
  };
}

// ---------------------------------------------------------------------------
// Tool registration (called per server instance)
// ---------------------------------------------------------------------------

function registerTools(server: McpServer): void {

// ---------------------------------------------------------------------------
// Tool: get_coverage_options
// ---------------------------------------------------------------------------

server.registerTool(
  "get_coverage_options",
  {
    title: "Get Coverage Options",
    description:
      "List all available Farmers Insurance auto coverage options with descriptions, showing which are included in each coverage tier (Basic, Standard, Premium).",
    inputSchema: {
      coverage_level: z
        .enum(["basic", "standard", "premium"])
        .optional()
        .describe("Filter to a specific coverage tier. Omit to see all tiers."),
    },
  },
  async ({ coverage_level }) => {
    let options = COVERAGE_OPTIONS;
    if (coverage_level) {
      options = options.filter((c) => c.included_in.includes(coverage_level));
    }

    const header = coverage_level
      ? `\n🛡️  Farmers Insurance — ${coverage_level.charAt(0).toUpperCase() + coverage_level.slice(1)} Coverage\n${"=".repeat(55)}`
      : `\n🛡️  Farmers Insurance — All Coverage Options\n${"=".repeat(55)}`;

    const lines = options.map(
      (c) =>
        `\n▸ ${c.name}\n  ${c.description}\n  Included in: ${c.included_in.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(", ")}\n  Typical limit: ${c.typical_limit}`
    );

    const footer = `\n${"─".repeat(55)}\nTiers: Basic (liability only) → Standard (+ collision/comprehensive) → Premium (full protection)\nCall 1-888-FARMERS or visit farmers.com for personalized options.`;

    return {
      content: [{ type: "text", text: header + "\n" + lines.join("\n") + "\n" + footer }],
    };
  }
);

// ---------------------------------------------------------------------------
// Tool: lookup_vehicle
// ---------------------------------------------------------------------------

server.registerTool(
  "lookup_vehicle",
  {
    title: "Look Up Vehicle",
    description:
      "Look up supported vehicle makes, models, and years for quoting. Use this to help customers identify their vehicle before requesting a quote.",
    inputSchema: {
      make: z
        .string()
        .optional()
        .describe("Vehicle make (e.g. Toyota, Ford, Tesla). Omit to list all supported makes."),
    },
  },
  async ({ make }) => {
    if (!make) {
      const makes = Object.keys(VEHICLE_CATALOG).sort();
      return {
        content: [
          {
            type: "text",
            text: `🚗  Supported Vehicle Makes\n${"=".repeat(40)}\n\n${makes.map((m) => `  • ${m}`).join("\n")}\n\nProvide a make to see available models and years.`,
          },
        ],
      };
    }

    const makeData = VEHICLE_CATALOG[make];
    if (!makeData) {
      const suggestion = Object.keys(VEHICLE_CATALOG).find(
        (m) => m.toLowerCase() === make.toLowerCase()
      );
      return {
        content: [
          {
            type: "text",
            text: suggestion
              ? `Make "${make}" not found. Did you mean "${suggestion}"?`
              : `Make "${make}" not found. Supported makes: ${Object.keys(VEHICLE_CATALOG).join(", ")}`,
          },
        ],
      };
    }

    const lines = Object.entries(makeData.models).map(
      ([model, info]) =>
        `  • ${model}  |  Years: ${info.years[0]}–${info.years[info.years.length - 1]}  |  Est. value (new): $${info.baseValue.toLocaleString()}`
    );

    return {
      content: [
        {
          type: "text",
          text: `🚗  ${make} — Available Models\n${"=".repeat(40)}\n\n${lines.join("\n")}\n\nUse get_auto_quote to generate a personalized insurance quote.`,
        },
      ],
    };
  }
);

// ---------------------------------------------------------------------------
// Tool: get_auto_quote
// ---------------------------------------------------------------------------

server.registerTool(
  "get_auto_quote",
  {
    title: "Get Auto Insurance Quote",
    description:
      "Generate a Farmers Insurance auto insurance quote based on driver information, vehicle details, and coverage preferences. Returns a detailed quote with premium breakdown, discounts, and included coverages.",
    inputSchema: {
      first_name: z.string().describe("Driver's first name"),
      last_name: z.string().describe("Driver's last name"),
      date_of_birth: z.string().describe("Driver's date of birth in YYYY-MM-DD format"),
      gender: z.enum(["male", "female", "non_binary"]).describe("Driver's gender"),
      marital_status: z
        .enum(["single", "married", "divorced", "widowed"])
        .describe("Driver's marital status"),
      zip_code: z.string().length(5).describe("5-digit US zip code for rating territory"),
      years_licensed: z.number().min(0).max(70).describe("Number of years the driver has held a license"),
      driving_record: z
        .enum(["clean", "minor_violations", "major_violations", "at_fault_accident"])
        .describe("Driver's recent driving record (past 3 years)"),
      vehicle_year: z.number().min(2000).max(2026).describe("Vehicle model year"),
      vehicle_make: z.string().describe("Vehicle manufacturer (e.g. Toyota, Ford, Tesla)"),
      vehicle_model: z.string().describe("Vehicle model (e.g. Camry, F-150, Model 3)"),
      annual_mileage: z.number().min(0).max(100000).describe("Estimated annual miles driven"),
      vehicle_usage: z
        .enum(["commute", "pleasure", "business"])
        .describe("Primary vehicle usage"),
      ownership_status: z
        .enum(["owned", "financed", "leased"])
        .describe("Vehicle ownership status"),
      coverage_level: z
        .enum(["basic", "standard", "premium"])
        .describe("Coverage tier: basic (liability only), standard (+ collision/comprehensive), premium (full protection)"),
      deductible: z
        .number()
        .describe("Preferred deductible amount in dollars (e.g. 250, 500, 1000, 2000)"),
    },
  },
  async (input) => {
    const quote = calculateQuote(input);

    const output = `
╔══════════════════════════════════════════════════════════════╗
║              🌾  FARMERS INSURANCE GROUP                     ║
║                  Auto Insurance Quote                        ║
╚══════════════════════════════════════════════════════════════╝

  Quote Number:    ${quote.quote_number}
  Date Generated:  ${new Date().toISOString().split("T")[0]}

─── POLICYHOLDER ──────────────────────────────────────────────
  Name:            ${quote.policyholder}
  Rating Region:   ${quote.region}

─── VEHICLE ───────────────────────────────────────────────────
  Vehicle:         ${quote.vehicle}
  Ownership:       ${input.ownership_status.charAt(0).toUpperCase() + input.ownership_status.slice(1)}

─── COVERAGE ──────────────────────────────────────────────────
  Coverage Tier:   ${quote.coverage_level}
  Deductible:      $${quote.deductible.toLocaleString()}

  Included Coverages:
${quote.coverages_included.map((c) => `    ✓ ${c}`).join("\n")}

─── PREMIUM ───────────────────────────────────────────────────
  ┌────────────────────────────────────────┐
  │  6-Month Premium:   $${quote.six_month_premium.toLocaleString().padStart(8)}        │
  │  Monthly Payment:   $${quote.monthly_payment.toLocaleString().padStart(8)} /mo     │
  │  Annual Premium:    $${quote.annual_premium.toLocaleString().padStart(8)}        │
  └────────────────────────────────────────┘

─── DISCOUNTS APPLIED ─────────────────────────────────────────
${quote.discounts_applied.map((d) => `  💚 ${d}`).join("\n")}

${quote.surcharges_applied.length > 0 ? `─── SURCHARGES ────────────────────────────────────────────────\n${quote.surcharges_applied.map((s) => `  ⚠️  ${s}`).join("\n")}` : ""}

─── POLICY PERIOD ─────────────────────────────────────────────
  Effective:       ${quote.effective_date}
  Expires:         ${quote.expiration_date}

${"═".repeat(62)}
  This quote is valid for 30 days. Final premium may vary based
  on verification of driving record and vehicle information.

  Ready to purchase? Contact your Farmers agent or call
  1-888-FARMERS | farmers.com

  ${input.ownership_status === "leased" || input.ownership_status === "financed" ? "⚠️  Note: Your lienholder may require comprehensive and collision\n  coverage. Standard or Premium tier is recommended." : ""}
${"═".repeat(62)}
`;

    return {
      content: [{ type: "text", text: output }],
    };
  }
);

} // end registerTools

// ---------------------------------------------------------------------------
// Create a new configured McpServer instance
// ---------------------------------------------------------------------------

function createServer(): McpServer {
  const server = new McpServer({
    name: "farmers-auto-quote",
    version: "1.0.0",
  });
  registerTools(server);
  return server;
}

// ---------------------------------------------------------------------------
// Start server (stdio or HTTP/SSE)
// ---------------------------------------------------------------------------

async function main() {
  const useHttp = process.argv.includes("--http") || !!process.env.PORT;

  if (useHttp) {
    const app = express();
    const transports: Record<string, SSEServerTransport | StreamableHTTPServerTransport> = {};

    // CORS for browser-based and cross-origin MCP clients
    app.use((_req, res, next) => {
      res.header("Access-Control-Allow-Origin", "*");
      res.header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
      res.header("Access-Control-Allow-Headers", "Content-Type, mcp-session-id, Accept");
      res.header("Access-Control-Expose-Headers", "mcp-session-id");
      if (_req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
      }
      next();
    });

    // Parse JSON bodies for POST requests
    app.use(express.json());

    // Health / info endpoint
    app.get("/", (_req, res) => {
      res.json({
        name: "Farmers Insurance Auto Quote MCP Server",
        version: "1.0.0",
        status: "running",
        endpoints: {
          mcp: "/mcp (Streamable HTTP — recommended for Webex AI Agent Studio)",
          sse: "/sse (legacy SSE)",
          message: "/message (legacy SSE messages)",
        },
        tools: ["get_auto_quote", "get_coverage_options", "lookup_vehicle"],
      });
    });

    // =========================================================================
    // Streamable HTTP transport (protocol version 2025-11-25)
    // Single endpoint handles GET (SSE stream), POST (messages), DELETE (close)
    // This is the recommended transport for Webex AI Agent Studio
    // =========================================================================
    app.all("/mcp", async (req, res) => {
      try {
        const sessionId = req.headers["mcp-session-id"] as string | undefined;
        let transport: StreamableHTTPServerTransport;

        if (sessionId && transports[sessionId]) {
          // Reuse existing transport for this session
          const existing = transports[sessionId];
          if (existing instanceof StreamableHTTPServerTransport) {
            transport = existing;
          } else {
            res.status(400).json({
              jsonrpc: "2.0",
              error: { code: -32000, message: "Session uses a different transport protocol" },
              id: null,
            });
            return;
          }
        } else if (!sessionId && req.method === "POST" && isInitializeRequest(req.body)) {
          // New session — create transport and server
          transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
            onsessioninitialized: (newSessionId) => {
              transports[newSessionId] = transport;
            },
          });
          transport.onclose = () => {
            const sid = transport.sessionId;
            if (sid && transports[sid]) {
              delete transports[sid];
            }
          };
          const server = createServer();
          await server.connect(transport);
        } else {
          res.status(400).json({
            jsonrpc: "2.0",
            error: { code: -32000, message: "Bad Request: No valid session or not an initialize request" },
            id: null,
          });
          return;
        }

        await transport.handleRequest(req, res, req.body);
      } catch (error) {
        console.error("Error handling /mcp request:", error);
        if (!res.headersSent) {
          res.status(500).json({
            jsonrpc: "2.0",
            error: { code: -32603, message: "Internal server error" },
            id: null,
          });
        }
      }
    });

    // =========================================================================
    // Legacy SSE transport (protocol version 2024-11-05)
    // Kept for backwards compatibility with older MCP clients
    // =========================================================================
    app.get("/sse", async (_req, res) => {
      const server = createServer();
      const transport = new SSEServerTransport("/message", res);
      transports[transport.sessionId] = transport;
      res.on("close", () => {
        delete transports[transport.sessionId];
      });
      await server.connect(transport);
    });

    app.post("/message", async (req, res) => {
      const sessionId = req.query.sessionId as string;
      const transport = transports[sessionId];
      if (transport && transport instanceof SSEServerTransport) {
        await transport.handlePostMessage(req, res);
      } else {
        res.status(400).send("Unknown session");
      }
    });

    const port = parseInt(process.env.PORT || "3000", 10);
    app.listen(port, () => {
      console.error(`Farmers Auto Quote MCP Server running on http://localhost:${port}`);
      console.error(`Streamable HTTP endpoint: http://localhost:${port}/mcp (recommended)`);
      console.error(`Legacy SSE endpoint: http://localhost:${port}/sse`);
      console.error(`Health check: http://localhost:${port}/`);
    });
  } else {
    // Default: stdio mode
    const server = createServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Farmers Auto Quote MCP Server running on stdio");
  }
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});
