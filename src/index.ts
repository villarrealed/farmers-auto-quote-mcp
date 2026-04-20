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
  zip_code: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  coverage_level: string;
  // Optional — defaults applied in calculateQuote
  date_of_birth?: string;
  gender?: string;
  marital_status?: string;
  years_licensed?: number;
  driving_record?: string;
  annual_mileage?: number;
  vehicle_usage?: string;
  ownership_status?: string;
  deductible?: number;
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
  // Apply sensible defaults for optional fields
  const dob = input.date_of_birth || "1985-01-15"; // ~40 years old
  const gender = input.gender || "non_binary";
  const maritalStatus = input.marital_status || "single";
  const yearsLicensed = input.years_licensed ?? 15;
  const drivingRecord = input.driving_record || "clean";
  const annualMileage = input.annual_mileage ?? 12000;
  const vehicleUsage = input.vehicle_usage || "commute";
  const ownershipStatus = input.ownership_status || "owned";
  const deductible = input.deductible ?? 500;

  const age = calculateAge(dob);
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
  switch (drivingRecord) {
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
  if (deductible >= 2000) {
    deductibleFactor = 0.82;
    discounts.push("High deductible discount (-18%)");
  } else if (deductible >= 1000) {
    deductibleFactor = 0.90;
    discounts.push("$1,000 deductible discount (-10%)");
  } else if (deductible <= 250) {
    deductibleFactor = 1.12;
    surcharges.push("Low deductible surcharge (+12%)");
  }

  // --- Mileage factor ---
  let mileageFactor = 1.0;
  if (annualMileage <= 5000) {
    mileageFactor = 0.90;
    discounts.push("Low mileage discount (-10%)");
  } else if (annualMileage <= 8000) {
    mileageFactor = 0.95;
    discounts.push("Below-average mileage discount (-5%)");
  } else if (annualMileage > 15000 && annualMileage <= 25000) {
    mileageFactor = 1.10;
    surcharges.push("High mileage surcharge (+10%)");
  } else if (annualMileage > 25000) {
    mileageFactor = 1.20;
    surcharges.push("Very high mileage surcharge (+20%)");
  }

  // --- Usage factor ---
  let usageFactor = 1.0;
  if (vehicleUsage === "pleasure") {
    usageFactor = 0.92;
    discounts.push("Pleasure-use discount (-8%)");
  } else if (vehicleUsage === "business") {
    usageFactor = 1.15;
    surcharges.push("Business-use surcharge (+15%)");
  }

  // --- Marital status ---
  let maritalFactor = 1.0;
  if (maritalStatus === "married") {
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
  if (yearsLicensed < 2) {
    experienceFactor = 1.30;
    surcharges.push("New driver surcharge (+30%)");
  } else if (yearsLicensed < 5) {
    experienceFactor = 1.10;
  } else if (yearsLicensed >= 10) {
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
    deductible: deductible,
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
    outputSchema: {
      coverages: z.array(z.object({
        name: z.string().describe("Coverage type name"),
        description: z.string().describe("What the coverage protects"),
        included_in: z.array(z.string()).describe("Which tiers include this coverage"),
        typical_limit: z.string().describe("Typical coverage limit"),
      })).describe("List of available coverage options"),
    },
  },
  async ({ coverage_level }) => {
    let options = COVERAGE_OPTIONS;
    if (coverage_level) {
      options = options.filter((c) => c.included_in.includes(coverage_level));
    }

    const structuredContent = {
      coverages: options.map((c) => ({
        name: c.name,
        description: c.description,
        included_in: c.included_in,
        typical_limit: c.typical_limit,
      })),
    };

    return {
      structuredContent,
      content: [{ type: "text", text: JSON.stringify(structuredContent, null, 2) }],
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
    outputSchema: {
      makes: z.array(z.string()).optional().describe("List of supported vehicle makes (when no make specified)"),
      make: z.string().optional().describe("The requested make"),
      models: z.array(z.object({
        name: z.string().describe("Model name"),
        year_range: z.string().describe("Available year range"),
        base_value: z.number().describe("Estimated new vehicle value in dollars"),
      })).optional().describe("Available models for the requested make"),
      error: z.string().optional().describe("Error message if make not found"),
    },
  },
  async ({ make }) => {
    if (!make) {
      const makes = Object.keys(VEHICLE_CATALOG).sort();
      const structuredContent = { makes };
      return {
        structuredContent,
        content: [{ type: "text", text: JSON.stringify(structuredContent, null, 2) }],
      };
    }

    const makeData = VEHICLE_CATALOG[make];
    if (!makeData) {
      const suggestion = Object.keys(VEHICLE_CATALOG).find(
        (m) => m.toLowerCase() === make.toLowerCase()
      );
      const structuredContent = {
        error: suggestion
          ? `Make "${make}" not found. Did you mean "${suggestion}"?`
          : `Make "${make}" not found. Supported makes: ${Object.keys(VEHICLE_CATALOG).join(", ")}`,
      };
      return {
        structuredContent,
        content: [{ type: "text", text: JSON.stringify(structuredContent, null, 2) }],
      };
    }

    const models = Object.entries(makeData.models).map(([model, info]) => ({
      name: model,
      year_range: `${info.years[0]}–${info.years[info.years.length - 1]}`,
      base_value: info.baseValue,
    }));

    const structuredContent = { make, models };
    return {
      structuredContent,
      content: [{ type: "text", text: JSON.stringify(structuredContent, null, 2) }],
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
      "Generate a Farmers Insurance auto insurance quote. Only requires basic info: name, zip code, vehicle, and coverage level. Returns premium pricing with coverage details.",
    inputSchema: {
      first_name: z.string().describe("Driver's first name"),
      last_name: z.string().describe("Driver's last name"),
      zip_code: z.string().length(5).describe("5-digit US zip code"),
      vehicle_year: z.number().min(2000).max(2026).describe("Vehicle model year"),
      vehicle_make: z.string().describe("Vehicle manufacturer (e.g. Toyota, Ford, Tesla)"),
      vehicle_model: z.string().describe("Vehicle model (e.g. Camry, F-150, Model 3)"),
      coverage_level: z
        .enum(["basic", "standard", "premium"])
        .describe("Coverage tier: basic (liability only), standard (+ collision/comprehensive), premium (full protection)"),
    },
    outputSchema: {
      quote_number: z.string().describe("Unique quote reference number"),
      date_generated: z.string().describe("Date the quote was generated (YYYY-MM-DD)"),
      policyholder: z.string().describe("Full name of the policyholder"),
      rating_region: z.string().describe("Insurance rating region based on zip code"),
      vehicle: z.string().describe("Vehicle year, make, and model"),
      coverage_tier: z.string().describe("Selected coverage tier"),
      deductible: z.number().describe("Deductible amount in dollars"),
      six_month_premium: z.number().describe("6-month premium in dollars"),
      monthly_payment: z.number().describe("Monthly payment amount in dollars"),
      annual_premium: z.number().describe("Annual premium in dollars"),
      coverages_included: z.array(z.string()).describe("List of included coverage types"),
      discounts_applied: z.array(z.string()).describe("List of discounts applied"),
      effective_date: z.string().describe("Policy effective date (YYYY-MM-DD)"),
      expiration_date: z.string().describe("Policy expiration date (YYYY-MM-DD)"),
    },
  },
  async (input) => {
    const quote = calculateQuote(input);

    const structuredContent = {
      quote_number: quote.quote_number,
      date_generated: new Date().toISOString().split("T")[0],
      policyholder: quote.policyholder,
      rating_region: quote.region,
      vehicle: quote.vehicle,
      coverage_tier: quote.coverage_level,
      deductible: quote.deductible,
      six_month_premium: quote.six_month_premium,
      monthly_payment: quote.monthly_payment,
      annual_premium: quote.annual_premium,
      coverages_included: quote.coverages_included,
      discounts_applied: quote.discounts_applied,
      effective_date: quote.effective_date,
      expiration_date: quote.expiration_date,
    };

    return {
      structuredContent,
      content: [{ type: "text", text: JSON.stringify(structuredContent, null, 2) }],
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
