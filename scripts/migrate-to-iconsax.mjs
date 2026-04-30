#!/usr/bin/env node
// One-shot migration: lucide-react -> iconsax-react.
// Rewrites import statements and renames icon usages across .ts/.tsx files.
// Icons without an iconsax equivalent (Loader2, X, Rocket, etc.) stay on lucide-react.

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd(), "app");

// lucide name -> iconsax name (omit entries that should stay on lucide-react)
const RENAME = {
  Activity: "Activity",
  AlertCircle: "InfoCircle",
  AlertTriangle: "Warning2",
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  Award: "Award",
  Bell: "Notification",
  Briefcase: "Briefcase",
  BriefcaseBusiness: "Briefcase",
  Building2: "Building",
  CalendarDays: "Calendar2",
  Camera: "Camera",
  Car: "Car",
  Check: "TickSquare",
  CheckCircle: "TickCircle",
  CheckCircle2: "TickCircle",
  ChevronDown: "ArrowDown2",
  ChevronLeft: "ArrowLeft2",
  ChevronRight: "ArrowRight2",
  Circle: "Status",
  CircleDashed: "Status",
  ClipboardCheck: "ClipboardTick",
  CreditCard: "Card",
  ExternalLink: "ExportCircle",
  Eye: "Eye",
  EyeOff: "EyeSlash",
  Facebook: "Facebook",
  FileCheck: "DocumentText",
  FileEdit: "DocumentText",
  FileText: "DocumentText",
  FileUp: "DocumentUpload",
  Heart: "Heart",
  HelpCircle: "MessageQuestion",
  Instagram: "Instagram",
  LayoutGrid: "Element4",
  ListChecks: "TaskSquare",
  Lock: "Lock",
  Mail: "Sms",
  Menu: "HambergerMenu",
  MessageSquare: "Message",
  Minus: "Minus",
  MinusCircle: "MinusCirlce",
  Monitor: "Monitor",
  MoreVertical: "More",
  Music2: "Music",
  Paperclip: "Paperclip",
  Pencil: "Edit",
  PencilLine: "Edit2",
  Phone: "Call",
  Plus: "Add",
  PlusCircle: "AddCircle",
  RefreshCcw: "Refresh2",
  Search: "SearchNormal",
  Send: "Send2",
  ShieldCheck: "ShieldTick",
  ShoppingBag: "ShoppingBag",
  ShoppingCart: "ShoppingCart",
  SlidersHorizontal: "Setting4",
  Sparkles: "MagicStar",
  Star: "Star",
  Trash2: "Trash",
  Upload: "DocumentUpload",
  User: "User",
  UserCircle2: "ProfileCircle",
  UserRound: "User",
  UserX: "UserRemove",
  Users: "Profile2User",
  Wallet: "Wallet",
  Youtube: "Youtube",
  Zap: "Flash",
};

// These icons have no iconsax-react equivalent; keep them on lucide-react.
// (X stays because iconsax has no plain X; Loader2 because it has no spinner.)
const KEEP_LUCIDE = new Set([
  "BrainCircuit",
  "Database",
  "Handshake",
  "Loader2",
  "LucideIcon",
  "Megaphone",
  "Rocket",
  "Undo2",
  "UploadCloud",
  "UserPlus",
  "X",
]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (
      (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) &&
      !/\.tmp\.\d+\.\d+$/.test(entry.name)
    ) {
      out.push(full);
    }
  }
  return out;
}

const importRe =
  /import\s*(type\s+)?\{([^}]+)\}\s*from\s*["']lucide-react["']\s*;?/g;

let totalFiles = 0;
let changedFiles = 0;
const unmappedSeen = new Set();

for (const file of walk(ROOT)) {
  const original = fs.readFileSync(file, "utf8");
  if (!/from\s+["']lucide-react["']/.test(original)) continue;
  totalFiles++;

  let src = original;

  // Collect every imported name across all lucide-react import statements,
  // and reserve the FIRST statement's position as the anchor for the
  // replacement imports. This preserves any leading directives like
  // "use client"/"use server" that must come before any imports.
  const collected = new Map(); // name -> { type: boolean }
  const ANCHOR = "__ICONSAX_MIGRATION_ANCHOR__";
  let anchored = false;
  src = src.replace(importRe, (_m, typeKw, body) => {
    const isAllType = !!typeKw;
    body
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((entry) => {
        const m2 = entry.match(/^(type\s+)?([A-Za-z0-9_]+)(?:\s+as\s+([A-Za-z0-9_]+))?$/);
        if (!m2) return;
        const isType = isAllType || !!m2[1];
        const name = m2[2];
        const existing = collected.get(name);
        if (!existing || (existing.type && !isType)) {
          collected.set(name, { type: isType });
        }
      });
    if (!anchored) {
      anchored = true;
      return ANCHOR;
    }
    return ""; // remove subsequent lucide-react imports
  });

  if (collected.size === 0) continue;

  const iconsaxNames = new Set();
  const lucideValueNames = new Set();
  const lucideTypeNames = new Set();

  for (const [name, info] of collected) {
    if (KEEP_LUCIDE.has(name)) {
      if (info.type) lucideTypeNames.add(name);
      else lucideValueNames.add(name);
      continue;
    }
    const target = RENAME[name];
    if (!target) {
      unmappedSeen.add(name);
      // Fall back to keeping it on lucide so the build still passes.
      if (info.type) lucideTypeNames.add(name);
      else lucideValueNames.add(name);
      continue;
    }
    iconsaxNames.add(target);

    // Rename usages in source. Word-boundary on both sides handles JSX
    // (<Name ...>, </Name>) and identifier references uniformly.
    if (name !== target) {
      const usageRe = new RegExp(`\\b${name}\\b`, "g");
      src = src.replace(usageRe, target);
    }
  }

  const newImports = [];
  if (iconsaxNames.size > 0) {
    const sorted = [...iconsaxNames].sort();
    newImports.push(`import { ${sorted.join(", ")} } from "iconsax-react";`);
  }
  if (lucideValueNames.size > 0 || lucideTypeNames.size > 0) {
    const parts = [];
    [...lucideTypeNames].sort().forEach((n) => parts.push(`type ${n}`));
    [...lucideValueNames].sort().forEach((n) => parts.push(n));
    newImports.push(`import { ${parts.join(", ")} } from "lucide-react";`);
  }

  // Drop the anchor in place of the original lucide-react import. If for some
  // reason no anchor was set (shouldn't happen because importRe matched),
  // fall back to prepending after any leading directives.
  const replacement = newImports.join("\n");
  if (src.includes(ANCHOR)) {
    src = src.replace(ANCHOR, replacement);
  } else {
    const directiveRe = /^((?:[^\S\n]*["'][^"'\n]*["']\s*;?\s*\n)+)/;
    if (directiveRe.test(src)) {
      src = src.replace(directiveRe, (m) => `${m}${replacement}\n`);
    } else {
      src = `${replacement}\n${src}`;
    }
  }

  // Tidy: collapse triple+ blank lines that came from removed imports.
  src = src.replace(/\n{3,}/g, "\n\n");

  if (src !== original) {
    fs.writeFileSync(file, src);
    changedFiles++;
  }
}

console.log(`Scanned: ${totalFiles} files with lucide-react imports`);
console.log(`Changed: ${changedFiles} files`);
if (unmappedSeen.size > 0) {
  console.log(
    `Unmapped (kept on lucide-react as a fallback): ${[...unmappedSeen].join(", ")}`
  );
}
