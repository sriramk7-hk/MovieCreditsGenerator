/**
 * Seed a curated set of built-in Templates + Projects + Credits.
 *
 * Composition for each seed comes from the existing Layout Preset recipes
 * (`client/packages/shared/layout-presets/*`) so the workspace `/templates`
 * preview and the editor's smart-apply render the same intended structure.
 *
 * Run from server/:
 *   npx tsx src/scripts/seed-builtin-templates.ts --dry-run
 *   npx tsx src/scripts/seed-builtin-templates.ts
 *   npx tsx src/scripts/seed-builtin-templates.ts --only=cinematic-single,two-up-cast
 *
 * Idempotent: skips any seed whose `projectName` already exists as a built-in
 * Project. To force re-create, run reset-builtin-templates.ts first.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { ProjectModel } from '../models/Project.model';
import { DEFAULT_TEMPLATE, type TemplateObject } from '../types/template.types';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import { LAYOUT_PRESETS } from '@shared/layout-presets/registry';
import type { LayoutPresetId } from '@shared/layout-presets/types';
import type { CreditSchema } from '@shared/types/credit.types';

const DRY_RUN = process.argv.includes('--dry-run');

function parseOnlyIds(): Set<string> | null {
  const arg = process.argv.find((a) => a.startsWith('--only='));
  if (!arg) return null;
  return new Set(
    arg
      .slice('--only='.length)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

// ── Sample credit shape used for every seed ──────────────────────────────────
// Matches the shape of `buildDummySchema()` in the TemplatesGallery so the
// preview's positional dummy-remap produces coherent-looking output.
function buildSampleCreditPayload() {
  return {
    userId: undefined,
    status: 'completed' as const,
    departments: [
      { name: 'DIRECTED BY', order: 0, roles: [
        { title: 'Director', order: 0, layoutType: 'block', entries: [{ name: 'A. Distinguished Director', type: 'text' }] },
      ] },
      { name: 'PRODUCED BY', order: 1, roles: [
        { title: 'Producer', order: 0, layoutType: 'block', entries: [
          { name: 'Executive Producer', type: 'text' },
          { name: 'Associate Producer', type: 'text' },
        ] },
      ] },
      { name: 'WRITTEN BY', order: 2, roles: [
        { title: 'Screenplay', order: 0, layoutType: 'block', entries: [{ name: 'Original Screenplay Author', type: 'text' }] },
      ] },
      { name: 'CAST', order: 3, roles: [
        { title: 'Lead Actor', order: 0, layoutType: 'block', entries: [
          { name: 'Lead Hero Name', characterName: 'The Hero', type: 'text' },
        ] },
        { title: 'Supporting Cast', order: 1, layoutType: 'block', entries: [
          { name: 'Supporting Actor A', type: 'text' },
          { name: 'Supporting Actor B', type: 'text' },
        ] },
      ] },
      { name: 'MUSIC', order: 4, roles: [
        { title: 'Original Score', order: 0, layoutType: 'block', entries: [{ name: 'Composer Name', type: 'text' }] },
      ] },
      { name: 'VISUAL EFFECTS', order: 5, roles: [
        { title: 'VFX Supervisor', order: 0, layoutType: 'block', entries: [{ name: 'VFX Supervisor Name', type: 'text' }] },
      ] },
    ],
  };
}

// ── SeedSpec ────────────────────────────────────────────────────────────────

interface SeedSpec {
  id: string;                       // stable slug — used for --only filtering
  name: string;                     // Template + Project display name
  projectName: string;              // built-in Project name (used for idempotency)
  description: string;
  genre: string;
  applyPrompt: string;              // curated author-intent hint fed to smart-apply agent
  presetId: LayoutPresetId;         // which layout preset recipe builds the composition
  styleOverrides?: Partial<TemplateObject>;
}

const SEEDS: SeedSpec[] = [
  {
    id: 'cinematic-single',
    name: 'Cinematic Single',
    projectName: 'Cinematic Single',
    description: 'Classic single-gutter scroll. White-on-black, gold department headers.',
    genre: 'classic',
    applyPrompt:
      'Single centered role|name gutter running full-length. Keep the pace slow and cinematic; ' +
      'preserve the gold department-header accent against a deep black background.',
    presetId: 'single-gutter',
    styleOverrides: {
      colors: {
        background: '#000000',
        entryName: '#FFFFFF',
        characterName: '#CCCCCC',
        roleTitle: '#B8B8B8',
        departmentHeader: '#D4AF37',
        accent: '#D4AF37',
      },
    },
  },
  {
    id: 'hanging-role-drama',
    name: 'Hanging Role — Drama',
    projectName: 'Hanging Role — Drama',
    description: 'Big role labels with long stacks of names beneath. Great for craft-heavy departments.',
    genre: 'drama',
    applyPrompt:
      'Single gutter with a wide gap after each role label so a stack of names beneath reads as one block. ' +
      'Sober palette, medium serif.',
    presetId: 'hanging-role',
    styleOverrides: {
      colors: {
        background: '#0B0B0F',
        entryName: '#F2F2F2',
        characterName: '#B8B8B8',
        roleTitle: '#A8A8A8',
        departmentHeader: '#EAD196',
      },
    },
  },
  {
    id: 'two-up-cast',
    name: 'Two-Up Cast',
    projectName: 'Two-Up Cast',
    description: 'Two side-by-side gutter blocks. Ideal for cast-heavy openings.',
    genre: 'ensemble',
    applyPrompt:
      'Pair adjacent roles into two side-by-side gutter blocks so cast credits read faster. ' +
      'Keep the type sizes generous so both columns stay legible on landscape.',
    presetId: 'two-up-gutter',
    styleOverrides: {
      colors: {
        background: '#08080C',
        entryName: '#FFFFFF',
        characterName: '#B8B8B8',
        roleTitle: '#9C9C9C',
        departmentHeader: '#C9A96E',
      },
    },
  },
  {
    id: 'three-up-broadcast',
    name: 'Three-Up Broadcast',
    projectName: 'Three-Up Broadcast',
    description: 'Three gutter columns per row. Dense, wide, broadcast-style.',
    genre: 'broadcast',
    applyPrompt:
      'Three gutter blocks across the frame. Dense reading; keep type sizes moderate so long names ' +
      'wrap inside their column rather than crashing into the next.',
    presetId: 'three-up-gutter',
    styleOverrides: {
      colors: {
        background: '#0A0F14',
        entryName: '#F5F5F5',
        characterName: '#A0A0A0',
        roleTitle: '#7F9CB5',
        departmentHeader: '#4EC5F1',
      },
    },
  },
  {
    id: 'left-flush-ledger',
    name: 'Left-Flush Ledger',
    projectName: 'Left-Flush Ledger',
    description: 'Big left-aligned department headers with indented role|name pairs beneath.',
    genre: 'documentary',
    applyPrompt:
      'Each department begins with a bold left-flush uppercase header, then indented role|name gutter ' +
      'pairs beneath. Long dept gap gives visual air between sections.',
    presetId: 'left-flush-ledger',
    styleOverrides: {
      colors: {
        background: '#000000',
        entryName: '#FFFFFF',
        characterName: '#BFBFBF',
        roleTitle: '#8F8F8F',
        departmentHeader: '#FFFFFF',
      },
    },
  },
  {
    id: 'stacked-pair-reveal',
    name: 'Stacked Pair Reveal',
    projectName: 'Stacked Pair Reveal',
    description: 'One role at a time. Big centered label above the name. Cinematic reveal cadence.',
    genre: 'cinematic',
    applyPrompt:
      'One role per card, centered. Big uppercase-tracked label above a large bold name. ' +
      'Fade between cards; keep pacing patient (3s per card).',
    presetId: 'stacked-pair-column',
    styleOverrides: {
      colors: {
        background: '#000000',
        entryName: '#FFFFFF',
        characterName: '#B8B8B8',
        roleTitle: '#A0A0A0',
        departmentHeader: '#D4AF37',
      },
    },
  },

  // ── New templates for launch ────────────────────────────────────────────────

  {
    id: 'streaming-dark',
    name: 'Streaming Dark',
    projectName: 'Streaming Dark',
    description: 'Clean sans-serif single gutter. The neutral streaming platform look.',
    genre: 'streaming',
    applyPrompt:
      'Single centered gutter. Clean sans-serif, tight spacing. Dark gray — not pure black. ' +
      'Neutral whites and grays. Fast but not rushed scroll pace.',
    presetId: 'single-gutter',
    styleOverrides: {
      colors: {
        background: '#111111',
        entryName: '#E8E8E8',
        characterName: '#909090',
        roleTitle: '#606060',
        departmentHeader: '#FFFFFF',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Inter', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600&display=swap' },
        roleTitle:        { fontFamily: 'Inter', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600&display=swap' },
        entryName:        { fontFamily: 'Inter', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600&display=swap' },
        characterName:    { fontFamily: 'Inter', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600&display=swap' },
      },
      spacing: { lineHeight: 52, entryGap: 10 },
    },
  },

  {
    id: 'wedding-ivory',
    name: 'Wedding Ivory',
    projectName: 'Wedding Ivory',
    description: 'Elegant ivory background with warm brown serif. Soft and dignified.',
    genre: 'wedding',
    applyPrompt:
      'Elegant single gutter on an ivory background. Script-adjacent serif. ' +
      'Warm brown tones. Slow, dignified scroll pace.',
    presetId: 'single-gutter',
    styleOverrides: {
      colors: {
        background: '#FAF7F2',
        entryName: '#3A2F2F',
        characterName: '#7A6A5A',
        roleTitle: '#9A8A7A',
        departmentHeader: '#8B6B4E',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Cormorant Garamond', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&display=swap' },
        roleTitle:        { fontFamily: 'Cormorant Garamond', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&display=swap', fontStyle: 'italic' },
        entryName:        { fontFamily: 'Cormorant Garamond', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&display=swap' },
        characterName:    { fontFamily: 'Cormorant Garamond', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&display=swap', fontStyle: 'italic' },
      },
      layout: { scrollSpeed: 38 },
    },
  },

  {
    id: 'horror-midnight',
    name: 'Horror Midnight',
    projectName: 'Horror Midnight',
    description: 'Blood-red department headers on near-black. Slow, menacing scroll.',
    genre: 'horror',
    applyPrompt:
      'Dark horror credits. Blood red accent on near-black. Slow menacing scroll. ' +
      'Dramatic serif with high contrast.',
    presetId: 'single-gutter',
    styleOverrides: {
      colors: {
        background: '#050505',
        entryName: '#DDDDDD',
        characterName: '#AA6666',
        roleTitle: '#883333',
        departmentHeader: '#CC2222',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Cinzel', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600&display=swap', fontWeight: 600 },
        roleTitle:        { fontFamily: 'Cinzel', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600&display=swap' },
        entryName:        { fontFamily: 'Cinzel', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600&display=swap' },
        characterName:    { fontFamily: 'Cinzel', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600&display=swap' },
      },
      layout: { scrollSpeed: 32 },
    },
  },

  {
    id: 'vintage-sepia',
    name: 'Vintage Sepia',
    projectName: 'Vintage Sepia',
    description: 'Warm sepia tones, cream text on dark brown. Victorian-era film aesthetic.',
    genre: 'classic',
    applyPrompt:
      'Vintage Hollywood hanging-role layout. Warm sepia tones, cream text on dark brown. ' +
      'Wide role labels. Playfair Display serif. Slow scroll.',
    presetId: 'hanging-role',
    styleOverrides: {
      colors: {
        background: '#1C160C',
        entryName: '#F5E8C8',
        characterName: '#C8A87A',
        roleTitle: '#A88A5A',
        departmentHeader: '#E8C87A',
        accent: '#E8C87A',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Playfair Display', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap', fontWeight: 700 },
        roleTitle:        { fontFamily: 'Playfair Display', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap', fontStyle: 'italic' },
        entryName:        { fontFamily: 'Playfair Display', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap' },
        characterName:    { fontFamily: 'Playfair Display', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&display=swap', fontStyle: 'italic' },
      },
    },
  },

  {
    id: 'sci-fi-neon',
    name: 'Sci-Fi Neon',
    projectName: 'Sci-Fi Neon',
    description: 'Neon cyan on deep space black. Geometric futuristic type.',
    genre: 'sci-fi',
    applyPrompt:
      'Futuristic sci-fi credits. Neon cyan accent on deep space black. ' +
      'Geometric tech font. Hanging role layout with stacked name blocks.',
    presetId: 'hanging-role',
    styleOverrides: {
      colors: {
        background: '#020810',
        entryName: '#E0F4FF',
        characterName: '#7AC8E8',
        roleTitle: '#2A8ABE',
        departmentHeader: '#00D4FF',
        accent: '#00D4FF',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Orbitron', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700&display=swap', fontWeight: 700 },
        roleTitle:        { fontFamily: 'Orbitron', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700&display=swap' },
        entryName:        { fontFamily: 'Orbitron', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700&display=swap' },
        characterName:    { fontFamily: 'Orbitron', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700&display=swap' },
      },
    },
  },

  {
    id: 'indie-film',
    name: 'Indie Film',
    projectName: 'Indie Film',
    description: 'Earthy warm tones, slab serif. Two-column indie arthouse feel.',
    genre: 'drama',
    applyPrompt:
      'Two-column indie film layout. Earthy warm tones, off-white on charcoal. ' +
      'Slab serif. Adjacent role pairs side-by-side.',
    presetId: 'two-up-gutter',
    styleOverrides: {
      colors: {
        background: '#1A1A18',
        entryName: '#E8E5DC',
        characterName: '#A8A090',
        roleTitle: '#706860',
        departmentHeader: '#C8B898',
        accent: '#C8B898',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Bitter', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Bitter:ital,wght@0,400;0,600;1,400&display=swap', fontWeight: 600 },
        roleTitle:        { fontFamily: 'Bitter', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Bitter:ital,wght@0,400;0,600;1,400&display=swap', fontStyle: 'italic' },
        entryName:        { fontFamily: 'Bitter', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Bitter:ital,wght@0,400;0,600;1,400&display=swap' },
        characterName:    { fontFamily: 'Bitter', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Bitter:ital,wght@0,400;0,600;1,400&display=swap', fontStyle: 'italic' },
      },
    },
  },

  {
    id: 'animation-bright',
    name: 'Animation Bright',
    projectName: 'Animation Bright',
    description: 'Vibrant orange headers on deep purple. Rounded type for animation.',
    genre: 'animation',
    applyPrompt:
      'Bright colorful animation credits. Two-column layout. Rounded friendly sans-serif. ' +
      'Vibrant orange department headers on deep purple background.',
    presetId: 'two-up-gutter',
    styleOverrides: {
      colors: {
        background: '#1A0F2E',
        entryName: '#FFFFFF',
        characterName: '#FFD4A8',
        roleTitle: '#B4A8FF',
        departmentHeader: '#FF9B3C',
        accent: '#FF9B3C',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Nunito', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=swap', fontWeight: 700 },
        roleTitle:        { fontFamily: 'Nunito', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=swap' },
        entryName:        { fontFamily: 'Nunito', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=swap' },
        characterName:    { fontFamily: 'Nunito', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=swap' },
      },
    },
  },

  {
    id: 'sports-broadcast',
    name: 'Sports Broadcast',
    projectName: 'Sports Broadcast',
    description: 'Dense three-column layout. Bold condensed sans on dark navy. Gold headers.',
    genre: 'broadcast',
    applyPrompt:
      'Dense three-column broadcast layout for sports documentaries. ' +
      'Bold condensed sans-serif. Yellow gold department headers on dark navy.',
    presetId: 'three-up-gutter',
    styleOverrides: {
      colors: {
        background: '#0F1923',
        entryName: '#FFFFFF',
        characterName: '#AAAAAA',
        roleTitle: '#5B8DB8',
        departmentHeader: '#FFD700',
        accent: '#FFD700',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Oswald', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;700&display=swap', fontWeight: 700 },
        roleTitle:        { fontFamily: 'Oswald', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;700&display=swap', fontWeight: 500 },
        entryName:        { fontFamily: 'Oswald', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;700&display=swap' },
        characterName:    { fontFamily: 'Oswald', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;700&display=swap' },
      },
    },
  },

  {
    id: 'corporate-clean',
    name: 'Corporate Clean',
    projectName: 'Corporate Clean',
    description: 'Light background, blue headers. Professional corporate documentary look.',
    genre: 'documentary',
    applyPrompt:
      'Clean corporate documentary credits. Left-flush ledger on a light background. ' +
      'Professional IBM Plex Sans. Blue department headers.',
    presetId: 'left-flush-ledger',
    styleOverrides: {
      colors: {
        background: '#F8F8F8',
        entryName: '#1A1A2E',
        characterName: '#4A4A6A',
        roleTitle: '#6A6A8A',
        departmentHeader: '#2E4A8A',
        accent: '#2E4A8A',
      },
      fonts: {
        departmentHeader: { fontFamily: 'IBM Plex Sans', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,300;0,400;0,600;1,300&display=swap', fontWeight: 600 },
        roleTitle:        { fontFamily: 'IBM Plex Sans', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,300;0,400;0,600;1,300&display=swap' },
        entryName:        { fontFamily: 'IBM Plex Sans', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,300;0,400;0,600;1,300&display=swap' },
        characterName:    { fontFamily: 'IBM Plex Sans', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,300;0,400;0,600;1,300&display=swap', fontStyle: 'italic' },
      },
    },
  },

  {
    id: 'music-video',
    name: 'Music Video',
    projectName: 'Music Video',
    description: 'Pure black and white. Heavy uppercase display font. Maximum contrast.',
    genre: 'music',
    applyPrompt:
      'Bold left-flush ledger. Pure black and white. Heavy Bebas Neue display font. ' +
      'Music video energy — high contrast, no gray.',
    presetId: 'left-flush-ledger',
    styleOverrides: {
      colors: {
        background: '#000000',
        entryName: '#FFFFFF',
        characterName: '#CCCCCC',
        roleTitle: '#999999',
        departmentHeader: '#FFFFFF',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Bebas Neue', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap' },
        roleTitle:        { fontFamily: 'Bebas Neue', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap' },
        entryName:        { fontFamily: 'Bebas Neue', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap' },
        characterName:    { fontFamily: 'Bebas Neue', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap' },
      },
    },
  },

  {
    id: 'award-ceremony',
    name: 'Award Ceremony',
    projectName: 'Award Ceremony',
    description: 'One name per card. Warm gold on near-black. Classic award-show elegance.',
    genre: 'cinematic',
    applyPrompt:
      'Award ceremony reveal cards. One name per card, centered. Warm gold on near-black. ' +
      'Classic Libre Baskerville serif. Slow, patient pacing.',
    presetId: 'stacked-pair-column',
    styleOverrides: {
      colors: {
        background: '#080808',
        entryName: '#F5DEB3',
        characterName: '#D4AF37',
        roleTitle: '#B8960C',
        departmentHeader: '#D4AF37',
        accent: '#D4AF37',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Libre Baskerville', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap', fontWeight: 700 },
        roleTitle:        { fontFamily: 'Libre Baskerville', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap', fontStyle: 'italic' },
        entryName:        { fontFamily: 'Libre Baskerville', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap' },
        characterName:    { fontFamily: 'Libre Baskerville', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap', fontStyle: 'italic' },
      },
    },
  },

  {
    id: 'thriller-minimal',
    name: 'Thriller Minimal',
    projectName: 'Thriller Minimal',
    description: 'Stark white on charcoal. No ornament. Clean Montserrat reveal cards.',
    genre: 'thriller',
    applyPrompt:
      'Minimalist thriller reveal. One card at a time, stark white on dark charcoal. ' +
      'No ornamentation. Tight tracking, clean Montserrat sans-serif.',
    presetId: 'stacked-pair-column',
    styleOverrides: {
      colors: {
        background: '#0C0C0C',
        entryName: '#E8E8E8',
        characterName: '#707070',
        roleTitle: '#505050',
        departmentHeader: '#E8E8E8',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Montserrat', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,400;0,600;1,300&display=swap', fontWeight: 600 },
        roleTitle:        { fontFamily: 'Montserrat', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,400;0,600;1,300&display=swap', fontWeight: 300 },
        entryName:        { fontFamily: 'Montserrat', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,400;0,600;1,300&display=swap' },
        characterName:    { fontFamily: 'Montserrat', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,400;0,600;1,300&display=swap', fontStyle: 'italic' },
      },
    },
  },

  // ── First seeds for the 3 previously-unused presets ─────────────────────────

  {
    id: 'film-noir',
    name: 'Film Noir',
    projectName: 'Film Noir',
    description: 'Dense two-panel layout. Old-style serif, near-black and white. Atmospheric.',
    genre: 'drama',
    applyPrompt:
      'Dense two-panel noir layout. Heavy text wall on one side. Old-style serifed IM Fell English type ' +
      'in high-contrast black and white. Atmospheric and tightly packed.',
    presetId: 'dense-two-panel',
    styleOverrides: {
      colors: {
        background: '#0A0A0A',
        entryName: '#DDDDDD',
        characterName: '#999999',
        roleTitle: '#888888',
        departmentHeader: '#FFFFFF',
      },
      fonts: {
        departmentHeader: { fontFamily: 'IM Fell English', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&display=swap', fontWeight: 400 },
        roleTitle:        { fontFamily: 'IM Fell English', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&display=swap', fontStyle: 'italic' },
        entryName:        { fontFamily: 'IM Fell English', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&display=swap' },
        characterName:    { fontFamily: 'IM Fell English', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&display=swap', fontStyle: 'italic' },
      },
    },
  },

  {
    id: 'docu-footage',
    name: 'Documentary Footage',
    projectName: 'Documentary Footage',
    description: 'Credits over footage area. Journalistic serif, clean and readable.',
    genre: 'documentary',
    applyPrompt:
      'Pairs-over-footage layout. Credits scroll at the bottom; footage placeholder fills the top. ' +
      'Clean journalistic Source Serif 4 on dark background.',
    presetId: 'pairs-over-footage',
    styleOverrides: {
      colors: {
        background: '#141414',
        entryName: '#F0F0F0',
        characterName: '#B0B0B0',
        roleTitle: '#888888',
        departmentHeader: '#FFFFFF',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Source Serif 4', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,wght@0,300;0,400;0,600;1,300&display=swap', fontWeight: 600 },
        roleTitle:        { fontFamily: 'Source Serif 4', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,wght@0,300;0,400;0,600;1,300&display=swap', fontStyle: 'italic' },
        entryName:        { fontFamily: 'Source Serif 4', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,wght@0,300;0,400;0,600;1,300&display=swap' },
        characterName:    { fontFamily: 'Source Serif 4', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,wght@0,300;0,400;0,600;1,300&display=swap', fontStyle: 'italic' },
      },
    },
  },

  {
    id: 'rom-com-pastel',
    name: 'Rom-Com Pastel',
    projectName: 'Rom-Com Pastel',
    description: 'Soft pastel pink on ivory. Three pairs per card. Light and romantic.',
    genre: 'comedy',
    applyPrompt:
      'Light romantic comedy credits. Pastel rose on soft ivory. Three label|name pairs per card. ' +
      'Rounded Quicksand sans-serif. Playful and uplifting pacing.',
    presetId: 'stacked-triad',
    styleOverrides: {
      colors: {
        background: '#FFF5F8',
        entryName: '#4A3040',
        characterName: '#9B6B8A',
        roleTitle: '#C49BAB',
        departmentHeader: '#E87DA0',
        accent: '#E87DA0',
      },
      fonts: {
        departmentHeader: { fontFamily: 'Quicksand', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600&display=swap', fontWeight: 600 },
        roleTitle:        { fontFamily: 'Quicksand', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600&display=swap', fontWeight: 500 },
        entryName:        { fontFamily: 'Quicksand', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600&display=swap' },
        characterName:    { fontFamily: 'Quicksand', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600&display=swap' },
      },
    },
  },
];

async function main() {
  const onlyIds = parseOnlyIds();
  const selected = onlyIds ? SEEDS.filter((s) => onlyIds.has(s.id)) : SEEDS;
  console.log(`[seed] mode=${DRY_RUN ? 'DRY RUN' : 'LIVE'}  seeds=${selected.length}${onlyIds ? ` (filtered from ${SEEDS.length})` : ''}`);

  const uri = process.env.MONGO_URI
    ?? `mongodb://${process.env.MONGO_HOST}:${process.env.MONGO_PORT}/${process.env.MONGO_DB}`;
  if (!uri || uri.startsWith('mongodb://undefined')) {
    throw new Error('MONGO_URI (or MONGO_HOST/MONGO_PORT/MONGO_DB) must be set');
  }
  await mongoose.connect(uri);

  let created = 0;
  let skippedExisting = 0;
  let failed = 0;

  for (const spec of selected) {
    try {
      // Idempotency: skip if a built-in Project with this name already exists.
      const existing = await ProjectModel.findOne({ isBuiltIn: true, projectName: spec.projectName });
      if (existing) {
        console.log(`[seed] ${spec.id} — skip (built-in project "${spec.projectName}" already exists at ${existing._id})`);
        skippedExisting++;
        continue;
      }

      if (DRY_RUN) {
        console.log(`[seed] ${spec.id} — would create: preset=${spec.presetId}, name="${spec.name}", genre=${spec.genre}`);
        created++;
        continue;
      }

      // 1) Persist the sample Credit so departments/roles/entries get real ObjectIds.
      const credit = new CreditModel(buildSampleCreditPayload());
      await credit.save();
      const creditPlain = credit.toObject() as unknown as CreditSchema;

      // 2) Merge template — start from DEFAULT_TEMPLATE, layer in curated style overrides.
      const merged = mergeTemplate(
        DEFAULT_TEMPLATE as TemplateObject,
        (spec.styleOverrides ?? {}) as Partial<TemplateObject>,
      );
      const templateDoc = new TemplateModel({
        ...merged,
        name: spec.name,
        description: spec.description,
        genre: spec.genre,
        applyPrompt: spec.applyPrompt,
        isBuiltIn: true,
        userId: undefined,
      });
      await templateDoc.save();

      // 3) Run the layout preset recipe against the persisted credit + merged template.
      //    Recipe returns { sequences, layerOrder, templateModifications }.
      const spec_recipe = LAYOUT_PRESETS[spec.presetId];
      if (!spec_recipe) throw new Error(`Unknown preset id: ${spec.presetId}`);
      const output = spec_recipe.recipe({
        credit: creditPlain,
        currentVideo: {
          sequences: [],
          freeElements: [],
          layerOrder: [],
          templateModifications: {},
          baseTemplateId: String(templateDoc._id),
        },
        currentTemplate: merged,
      });

      // 4) Persist the built-in Project.
      const projectDoc = new ProjectModel({
        userId: undefined,
        projectName: spec.projectName,
        isBuiltIn: true,
        status: 'active',
        creditId: credit._id,
        videos: [
          {
            videoName: 'Template Preview',
            baseTemplateId: templateDoc._id,
            templateModifications: output.templateModifications ?? {},
            departmentOverrides: [],
            roleOverrides: [],
            entryOverrides: [],
            sequences: output.sequences ?? [],
            layerOrder: output.layerOrder ?? [],
            freeElements: [],
          } as any,
        ] as any,
      });
      await projectDoc.save();

      const projectId = String(projectDoc._id);
      const templateId = String(templateDoc._id);
      const creditId = String(credit._id);
      console.log(`[seed] ${spec.id} — created: project=${projectId}  template=${templateId}  credit=${creditId}`);
      created++;
    } catch (err) {
      console.error(`[seed] ${spec.id} — FAILED:`, err);
      failed++;
    }
  }

  console.log('\n[seed] summary');
  console.log(`  ${DRY_RUN ? 'would create' : 'created'}:            ${created}`);
  console.log(`  skipped (already exists): ${skippedExisting}`);
  console.log(`  failed:                   ${failed}`);
  if (DRY_RUN) console.log('  (dry-run — no writes performed)');

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[seed] failed:', err);
  process.exit(1);
});
