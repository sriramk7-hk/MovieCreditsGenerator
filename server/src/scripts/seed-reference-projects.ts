/**
 * One-time seed script: populates the referenceprojects collection with built-in style blueprints.
 * Run from server/: npx ts-node -r tsconfig-paths/register src/scripts/seed-reference-projects.ts
 *
 * structureBlueprint mirrors VideoDeliverable:
 *   - templateModifications : Partial<TemplateObject>   — colors / fonts / spacing / layout
 *   - sequences             : VideoSequence[]           — card, scroll, opening-card, end-card
 *   - freeElements          : FreeElement[]             — overlays (bg image, copyright, decorative)
 *   - layerOrder            : string[]                  — index 0 = top z-index; bg always last
 *
 * CardTextElement.roleId / isRoleTitle:
 *   roleId = "" is a placeholder; the caller substitutes the real Role._id.
 *   isRoleTitle = true  → renderer draws the role title text
 *   isRoleTitle = false → renderer draws all entry names under that role
 *
 * renderManifest.targetId = "" for role items — placeholder, substituted when applied.
 *
 * Background assets (full-canvas, fixed, last in layerOrder):
 *   https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/preinstalled/backgrounds/abstract-envelope.svg
 *   https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/preinstalled/backgrounds/cornered-stairs.svg
 * Decorative asset:
 *   https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/preinstalled/cute-animals/elk-svgrepo-com.svg
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { ReferenceProjectModel } from '../models/ReferenceProject.model';
import { embedReferenceProject } from '../services/embedding.service';

const BG_STAIRS   = 'https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/preinstalled/backgrounds/cornered-stairs.svg';
const BG_ENVELOPE = 'https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/preinstalled/backgrounds/abstract-envelope.svg';
const ELK         = 'https://pub-4914758e6f2f416ca2ddaf66d7fe6f8b.r2.dev/preinstalled/cute-animals/elk-svgrepo-com.svg';

/** Full-canvas fixed background free-element */
function bgImage(id: string, url: string, opacity = 0.08) {
  return { id, type: 'image', url, x: 0, y: 0, width: 1920, height: 1080, fixed: true, objectFit: 'cover', opacity };
}

/** Fixed copyright text pinned to bottom-centre */
function copyright(id: string, color: string, fontFamily: string) {
  return {
    id,
    type: 'text',
    text: '© 2025 All Rights Reserved. No part of this film may be reproduced without written permission.',
    fontConfig: { fontSize: 16, fontFamily, fontWeight: 300, color, textAlign: 'center', letterSpacing: 0.5 },
    x: 960,
    y: 1052,
    width: 1600,
    fixed: true,
    opacity: 0.55,
  };
}

/** Decorative elk in bottom-right corner */
function elk(id: string, opacity = 0.3) {
  return { id, type: 'image', url: ELK, x: 1730, y: 888, width: 152, height: 148, fixed: true, opacity };
}

const BLUEPRINTS = [

  // ─────────────────────────────────────────────────────
  // 1. Classic Noir
  // ─────────────────────────────────────────────────────
  {
    name: 'Classic Noir',
    description: 'Deep black high-contrast cinematic roll with silver-white credits, Courier Bold department headers, and dramatic vertical spacing. Perfect for crime thrillers, detective stories, and dark mysteries.',
    genre: 'noir',
    tags: ['dark', 'high-contrast', 'cinematic', 'mysterious', 'black-and-white', 'film-noir', 'thriller'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#0A0A0A', entryName: '#E8E8E8', characterName: '#AAAAAA', roleTitle: '#C0C0C0', departmentHeader: '#FFFFFF', accent: '#888888' },
        fonts: {
          departmentHeader: { fontFamily: 'Courier New', fontWeight: 700, fontSize: 58, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'Courier New', fontWeight: 400, fontSize: 40, fontStyle: 'italic' },
          entryName:        { fontFamily: 'Courier New', fontWeight: 300, fontSize: 36 },
          characterName:    { fontFamily: 'Courier New', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 100, roleGap: 60, entryGap: 18, titleEntryGap: 24, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 60, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-noir-opening',
          type: 'opening-card',
          label: 'Title Card',
          durationInSeconds: 6,
          sequenceOverrides: {
            backgroundColor: '#0A0A0A',
            animationType: 'fade',
            textElements: [
              { id: 'bp-noir-t1', text: 'A PRODUCTION', x: 960, y: 460, color: '#888888', fontSize: 24, fontFamily: 'Courier New', fontWeight: 400, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase' },
              { id: 'bp-noir-t2', text: 'TITLE', x: 960, y: 540, color: '#FFFFFF', fontSize: 72, fontFamily: 'Courier New', fontWeight: 700, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
            ],
          },
        },
        // Standalone card referencing the director role — no scroll, just a cinematic card
        {
          id: 'bp-noir-dircard',
          type: 'card',
          label: 'Director Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#0A0A0A',
            animationType: 'fade',
            textElements: [
              // isRoleTitle: true → renderer draws the role title (e.g. "Directed by")
              { id: 'bp-noir-dir-rt', text: 'Directed by', x: 960, y: 430, roleId: '', isRoleTitle: true, color: '#888888', fontSize: 26, fontFamily: 'Courier New', fontWeight: 400, textAlign: 'center', fontStyle: 'italic', letterSpacing: 3 },
              // isRoleTitle: false → renderer draws entry names under that role
              { id: 'bp-noir-dir-en', text: 'Director Name', x: 960, y: 540, roleId: '', isRoleTitle: false, color: '#FFFFFF', fontSize: 60, fontFamily: 'Courier New', fontWeight: 700, textAlign: 'center', letterSpacing: 2 },
            ],
          },
        },
        {
          id: 'bp-noir-scroll',
          type: 'scroll',
          label: 'Main Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-noir-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#0A0A0A',
            animationType: 'fade',
            textElements: [
              { id: 'bp-noir-e1', text: 'THE END', x: 960, y: 540, color: '#FFFFFF', fontSize: 64, fontFamily: 'Courier New', fontWeight: 700, textAlign: 'center', letterSpacing: 12, textTransform: 'uppercase' },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-noir-copyright', '#888888', 'Courier New'),
        bgImage('bp-noir-bg', BG_STAIRS, 0.06),
      ],
      // index 0 = top z-index; bg always last = lowest z-index
      layerOrder: ['sequences', 'bp-noir-copyright', 'bp-noir-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 2. Modern Minimal
  // ─────────────────────────────────────────────────────
  {
    name: 'Modern Minimal',
    description: 'Clean white background with charcoal text, Inter light typeface, and tight editorial spacing. Suits contemporary dramas, indie films, and corporate productions where readability is paramount.',
    genre: 'minimal',
    tags: ['minimal', 'clean', 'white', 'contemporary', 'editorial', 'simple', 'modern', 'indie'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#FFFFFF', entryName: '#1A1A1A', characterName: '#555555', roleTitle: '#333333', departmentHeader: '#000000', accent: '#999999' },
        fonts: {
          departmentHeader: { fontFamily: 'Inter', fontWeight: 600, fontSize: 52, textTransform: 'uppercase', letterSpacing: 6 },
          roleTitle:        { fontFamily: 'Inter', fontWeight: 400, fontSize: 38 },
          entryName:        { fontFamily: 'Inter', fontWeight: 300, fontSize: 34 },
          characterName:    { fontFamily: 'Inter', fontWeight: 300, fontSize: 30, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 48, departmentGap: 80, roleGap: 48, entryGap: 14, titleEntryGap: 20, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-min-scroll',
          type: 'scroll',
          label: 'Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-min-end',
          type: 'end-card',
          label: 'End',
          durationInSeconds: 3,
          sequenceOverrides: {
            backgroundColor: '#FFFFFF',
            animationType: 'fade',
            textElements: [
              { id: 'bp-min-e1', text: 'Thank you for watching', x: 960, y: 540, color: '#333333', fontSize: 32, fontFamily: 'Inter', fontWeight: 300, textAlign: 'center', letterSpacing: 2 },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-min-copyright', '#999999', 'Inter'),
        bgImage('bp-min-bg', BG_ENVELOPE, 0.04),
      ],
      layerOrder: ['sequences', 'bp-min-copyright', 'bp-min-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 3. Cinematic Epic
  // ─────────────────────────────────────────────────────
  {
    name: 'Cinematic Epic',
    description: 'Deep navy background with gold department headers, Playfair Display serif font, and dramatic wide spacing. Designed for fantasy epics, historical dramas, and blockbuster action films with a prestige feel.',
    genre: 'epic',
    tags: ['epic', 'cinematic', 'gold', 'navy', 'dramatic', 'blockbuster', 'fantasy', 'action', 'serif', 'prestige'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#050A1A', entryName: '#E8E0CC', characterName: '#B8A890', roleTitle: '#C8C0B0', departmentHeader: '#D4A820', accent: '#D4A820' },
        fonts: {
          departmentHeader: { fontFamily: 'Playfair Display', fontWeight: 700, fontSize: 62, textTransform: 'uppercase', letterSpacing: 5 },
          roleTitle:        { fontFamily: 'Playfair Display', fontWeight: 400, fontSize: 44, fontStyle: 'italic' },
          entryName:        { fontFamily: 'Playfair Display', fontWeight: 400, fontSize: 38 },
          characterName:    { fontFamily: 'Playfair Display', fontWeight: 300, fontSize: 34, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 58, departmentGap: 120, roleGap: 70, entryGap: 20, titleEntryGap: 28, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 50, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-epic-opening',
          type: 'opening-card',
          label: 'Studio Card',
          durationInSeconds: 6,
          sequenceOverrides: {
            backgroundColor: '#050A1A',
            animationType: 'zoom',
            textElements: [
              { id: 'bp-epic-t1', text: 'AN EPIC PRODUCTION', x: 960, y: 430, color: '#D4A820', fontSize: 28, fontFamily: 'Playfair Display', fontWeight: 400, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-epic-t2', text: 'TITLE', x: 960, y: 540, color: '#E8E0CC', fontSize: 80, fontFamily: 'Playfair Display', fontWeight: 700, textAlign: 'center', letterSpacing: 4 },
            ],
          },
        },
        // Standalone director card — role reference, no scroll
        {
          id: 'bp-epic-dircard',
          type: 'card',
          label: 'Director Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#050A1A',
            animationType: 'fade',
            textElements: [
              { id: 'bp-epic-dir-rt', text: 'Directed by', x: 960, y: 400, roleId: '', isRoleTitle: true, color: '#D4A820', fontSize: 30, fontFamily: 'Playfair Display', fontWeight: 400, textAlign: 'center', fontStyle: 'italic', letterSpacing: 2 },
              { id: 'bp-epic-dir-en', text: 'Director Name', x: 960, y: 530, roleId: '', isRoleTitle: false, color: '#E8E0CC', fontSize: 64, fontFamily: 'Playfair Display', fontWeight: 700, textAlign: 'center' },
            ],
          },
        },
        // Standalone producer card — role reference, no scroll
        {
          id: 'bp-epic-prodcard',
          type: 'card',
          label: 'Producer Card',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#050A1A',
            animationType: 'fade',
            textElements: [
              { id: 'bp-epic-prod-rt', text: 'Produced by', x: 960, y: 410, roleId: '', isRoleTitle: true, color: '#C8C0B0', fontSize: 28, fontFamily: 'Playfair Display', fontWeight: 300, textAlign: 'center', fontStyle: 'italic', letterSpacing: 2 },
              { id: 'bp-epic-prod-en', text: 'Producer Name', x: 960, y: 530, roleId: '', isRoleTitle: false, color: '#E8E0CC', fontSize: 56, fontFamily: 'Playfair Display', fontWeight: 700, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-epic-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-epic-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 6,
          sequenceOverrides: {
            backgroundColor: '#050A1A',
            animationType: 'fade',
            textElements: [
              { id: 'bp-epic-e1', text: 'THE END', x: 960, y: 490, color: '#D4A820', fontSize: 72, fontFamily: 'Playfair Display', fontWeight: 700, textAlign: 'center', letterSpacing: 10, textTransform: 'uppercase' },
              { id: 'bp-epic-e2', text: 'No animals were harmed in the making of this film.', x: 960, y: 630, color: '#7A7060', fontSize: 20, fontFamily: 'Playfair Display', fontWeight: 300, textAlign: 'center', fontStyle: 'italic' },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-epic-copyright', '#7A7060', 'Playfair Display'),
        // Elk as a subtle decorative seal, lower-right corner
        elk('bp-epic-elk', 0.18),
        bgImage('bp-epic-bg', BG_STAIRS, 0.07),
      ],
      layerOrder: ['sequences', 'bp-epic-copyright', 'bp-epic-elk', 'bp-epic-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 4. Sci-Fi Neon
  // ─────────────────────────────────────────────────────
  {
    name: 'Sci-Fi Neon',
    description: 'Near-black background with cyan and magenta neon accents, Space Mono typeface, and ultra-modern futuristic layout. Built for science fiction, cyberpunk, and tech thrillers with high-energy visual style.',
    genre: 'sci-fi',
    tags: ['sci-fi', 'neon', 'cyberpunk', 'futuristic', 'tech', 'cyan', 'magenta', 'monospace', 'glow', 'space'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#050508', entryName: '#E0E8F0', characterName: '#80A0C0', roleTitle: '#00D4D4', departmentHeader: '#FF00CC', accent: '#00FFFF' },
        fonts: {
          departmentHeader: { fontFamily: 'Space Mono', fontWeight: 700, fontSize: 54, textTransform: 'uppercase', letterSpacing: 8 },
          roleTitle:        { fontFamily: 'Space Mono', fontWeight: 400, fontSize: 40, letterSpacing: 2 },
          entryName:        { fontFamily: 'Space Mono', fontWeight: 400, fontSize: 34 },
          characterName:    { fontFamily: 'Space Mono', fontWeight: 400, fontSize: 30 },
        },
        spacing: { lineHeight: 54, departmentGap: 100, roleGap: 56, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 65, fps: 60, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-scifi-opening',
          type: 'opening-card',
          label: 'System Boot',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#050508',
            animationType: 'slide',
            textElements: [
              { id: 'bp-scifi-t1', text: 'SYSTEM ONLINE', x: 960, y: 415, color: '#00FFFF', fontSize: 22, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center', letterSpacing: 10, textTransform: 'uppercase' },
              { id: 'bp-scifi-t2', text: 'TITLE', x: 960, y: 520, color: '#E0E8F0', fontSize: 76, fontFamily: 'Space Mono', fontWeight: 700, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-scifi-t3', text: '2077', x: 960, y: 630, color: '#FF00CC', fontSize: 36, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center', letterSpacing: 12 },
            ],
          },
        },
        // Standalone director card — role reference, no scroll
        {
          id: 'bp-scifi-dircard',
          type: 'card',
          label: 'Director Card',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#050508',
            animationType: 'slide',
            textElements: [
              { id: 'bp-scifi-dir-rt', text: '// DIRECTED_BY', x: 960, y: 410, roleId: '', isRoleTitle: true, color: '#FF00CC', fontSize: 24, fontFamily: 'Space Mono', fontWeight: 700, textAlign: 'center', letterSpacing: 5, textTransform: 'uppercase' },
              { id: 'bp-scifi-dir-en', text: 'Director Name', x: 960, y: 530, roleId: '', isRoleTitle: false, color: '#00FFFF', fontSize: 56, fontFamily: 'Space Mono', fontWeight: 700, textAlign: 'center', letterSpacing: 2 },
            ],
          },
        },
        {
          id: 'bp-scifi-castscroll',
          type: 'scroll',
          label: 'Lead Cast',
          durationInSeconds: 0,
          isSelectiveScroll: true,
          renderManifest: [
            { targetId: '', itemType: 'text-block', order: 0, textContent: '// CREW.LIST', styleOverride: { color: '#FF00CC', fontSize: 24, fontFamily: 'Space Mono', fontWeight: 700, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' } },
            { targetId: '', itemType: 'role', order: 1 },
            { targetId: '', itemType: 'role', order: 2 },
          ],
        },
        {
          id: 'bp-scifi-fullcredits',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-scifi-end',
          type: 'end-card',
          label: 'System Off',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#050508',
            animationType: 'fade',
            textElements: [
              { id: 'bp-scifi-e1', text: '// END OF LINE', x: 960, y: 530, color: '#00FFFF', fontSize: 40, fontFamily: 'Space Mono', fontWeight: 700, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase' },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-scifi-copyright', '#4A6080', 'Space Mono'),
        bgImage('bp-scifi-bg', BG_ENVELOPE, 0.09),
      ],
      layerOrder: ['sequences', 'bp-scifi-copyright', 'bp-scifi-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 5. Vintage Hollywood
  // ─────────────────────────────────────────────────────
  {
    name: 'Vintage Hollywood',
    description: 'Warm cream and sepia palette with Didact Gothic and elegant wide spacing. Evokes classic Hollywood glamour and old-school prestige productions from the golden age of cinema.',
    genre: 'vintage',
    tags: ['vintage', 'classic', 'hollywood', 'golden-age', 'sepia', 'cream', 'elegant', 'serif', 'glamour', 'old-school'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#F5F0E8', entryName: '#2A1A0A', characterName: '#6A4A2A', roleTitle: '#4A2A0A', departmentHeader: '#1A0A00', accent: '#8B6914' },
        fonts: {
          departmentHeader: { fontFamily: 'Didact Gothic', fontWeight: 700, fontSize: 56, textTransform: 'uppercase', letterSpacing: 6 },
          roleTitle:        { fontFamily: 'Didact Gothic', fontWeight: 400, fontSize: 42, fontStyle: 'italic' },
          entryName:        { fontFamily: 'Didact Gothic', fontWeight: 400, fontSize: 36 },
          characterName:    { fontFamily: 'Didact Gothic', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 56, departmentGap: 110, roleGap: 65, entryGap: 18, titleEntryGap: 26, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 45, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-vtg-opening',
          type: 'opening-card',
          label: 'Studio Logo Card',
          durationInSeconds: 7,
          sequenceOverrides: {
            backgroundColor: '#F5F0E8',
            animationType: 'fade',
            textElements: [
              { id: 'bp-vtg-t1', text: 'PRESENTS', x: 960, y: 420, color: '#8B6914', fontSize: 26, fontFamily: 'Didact Gothic', fontWeight: 400, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase' },
              { id: 'bp-vtg-t2', text: 'TITLE', x: 960, y: 530, color: '#1A0A00', fontSize: 80, fontFamily: 'Didact Gothic', fontWeight: 700, textAlign: 'center', letterSpacing: 3 },
            ],
          },
        },
        // Standalone director card — role reference
        {
          id: 'bp-vtg-dircard',
          type: 'card',
          label: 'Director Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#F5F0E8',
            animationType: 'fade',
            textElements: [
              { id: 'bp-vtg-dir-rt', text: 'Directed by', x: 960, y: 410, roleId: '', isRoleTitle: true, color: '#8B6914', fontSize: 28, fontFamily: 'Didact Gothic', fontWeight: 400, textAlign: 'center', fontStyle: 'italic', letterSpacing: 3 },
              { id: 'bp-vtg-dir-en', text: 'Director Name', x: 960, y: 540, roleId: '', isRoleTitle: false, color: '#1A0A00', fontSize: 62, fontFamily: 'Didact Gothic', fontWeight: 700, textAlign: 'center' },
            ],
          },
        },
        // Standalone lead cast card — role reference
        {
          id: 'bp-vtg-castcard',
          type: 'card',
          label: 'Lead Cast Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#F5F0E8',
            animationType: 'fade',
            textElements: [
              { id: 'bp-vtg-cast-rt', text: 'Starring', x: 960, y: 400, roleId: '', isRoleTitle: true, color: '#6A4A2A', fontSize: 28, fontFamily: 'Didact Gothic', fontWeight: 300, textAlign: 'center', fontStyle: 'italic', letterSpacing: 4 },
              { id: 'bp-vtg-cast-en', text: 'Actor Names', x: 960, y: 530, roleId: '', isRoleTitle: false, color: '#2A1A0A', fontSize: 58, fontFamily: 'Didact Gothic', fontWeight: 700, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-vtg-scroll',
          type: 'scroll',
          label: 'Credits Roll',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-vtg-end',
          type: 'end-card',
          label: 'Fin',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#F5F0E8',
            animationType: 'fade',
            textElements: [
              { id: 'bp-vtg-e1', text: 'FIN', x: 960, y: 540, color: '#1A0A00', fontSize: 80, fontFamily: 'Didact Gothic', fontWeight: 700, textAlign: 'center', letterSpacing: 14, textTransform: 'uppercase' },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-vtg-copyright', '#8B7050', 'Didact Gothic'),
        // Elk adds a vintage-nature decorative touch
        elk('bp-vtg-elk', 0.25),
        bgImage('bp-vtg-bg', BG_STAIRS, 0.05),
      ],
      layerOrder: ['sequences', 'bp-vtg-copyright', 'bp-vtg-elk', 'bp-vtg-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 6. Horror Dark
  // ─────────────────────────────────────────────────────
  {
    name: 'Horror Dark',
    description: 'Near-black background with deep crimson red accents, heavy italic bold fonts, and unsettling wide letter spacing. Crafted for horror, psychological thrillers, and dark supernatural films.',
    genre: 'horror',
    tags: ['horror', 'dark', 'scary', 'crimson', 'red', 'psychological', 'thriller', 'supernatural', 'gothic'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#080508', entryName: '#D8D0D0', characterName: '#A09090', roleTitle: '#CC3333', departmentHeader: '#FF0000', accent: '#880000' },
        fonts: {
          departmentHeader: { fontFamily: 'Georgia', fontWeight: 700, fontSize: 60, textTransform: 'uppercase', letterSpacing: 3, fontStyle: 'italic' },
          roleTitle:        { fontFamily: 'Georgia', fontWeight: 700, fontSize: 42, fontStyle: 'italic' },
          entryName:        { fontFamily: 'Georgia', fontWeight: 400, fontSize: 36 },
          characterName:    { fontFamily: 'Georgia', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 54, departmentGap: 96, roleGap: 58, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 58, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-horror-opening',
          type: 'opening-card',
          label: 'Title Reveal',
          durationInSeconds: 7,
          sequenceOverrides: {
            backgroundColor: '#080508',
            animationType: 'zoom',
            textElements: [
              { id: 'bp-horror-t1', text: 'YOU WILL NEVER SLEEP AGAIN AFTER...', x: 960, y: 395, color: '#880000', fontSize: 20, fontFamily: 'Georgia', fontWeight: 400, textAlign: 'center', letterSpacing: 4, fontStyle: 'italic' },
              { id: 'bp-horror-t2', text: 'TITLE', x: 960, y: 520, color: '#FF0000', fontSize: 84, fontFamily: 'Georgia', fontWeight: 700, textAlign: 'center', letterSpacing: 2, fontStyle: 'italic' },
            ],
          },
        },
        // Standalone director card — ominous, roleId referenced
        {
          id: 'bp-horror-dircard',
          type: 'card',
          label: 'Director Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#080508',
            animationType: 'zoom',
            textElements: [
              { id: 'bp-horror-dir-rt', text: 'A Film By', x: 960, y: 420, roleId: '', isRoleTitle: true, color: '#880000', fontSize: 26, fontFamily: 'Georgia', fontWeight: 400, textAlign: 'center', fontStyle: 'italic', letterSpacing: 3 },
              { id: 'bp-horror-dir-en', text: 'Director Name', x: 960, y: 545, roleId: '', isRoleTitle: false, color: '#CC3333', fontSize: 60, fontFamily: 'Georgia', fontWeight: 700, textAlign: 'center', fontStyle: 'italic' },
            ],
          },
        },
        {
          id: 'bp-horror-scroll',
          type: 'scroll',
          label: 'Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-horror-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#080508',
            animationType: 'fade',
            textElements: [
              { id: 'bp-horror-e1', text: 'THEY ARE STILL OUT THERE', x: 960, y: 520, color: '#CC3333', fontSize: 36, fontFamily: 'Georgia', fontWeight: 700, textAlign: 'center', letterSpacing: 6, fontStyle: 'italic' },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-horror-copyright', '#5A3030', 'Georgia'),
        bgImage('bp-horror-bg', BG_STAIRS, 0.06),
      ],
      layerOrder: ['sequences', 'bp-horror-copyright', 'bp-horror-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 7. Romance Pastel
  // ─────────────────────────────────────────────────────
  {
    name: 'Romance Pastel',
    description: 'Soft blush-white background with rose and dusty pink tones, Garamond italic entryName, and warm delicate spacing. Ideal for romantic comedies, love stories, and heartfelt dramas.',
    genre: 'romance',
    tags: ['romance', 'pastel', 'soft', 'pink', 'rose', 'love', 'warm', 'delicate', 'romantic', 'gentle'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#FFF8F8', entryName: '#3A1A20', characterName: '#8A5060', roleTitle: '#C06070', departmentHeader: '#D4606A', accent: '#E89090' },
        fonts: {
          departmentHeader: { fontFamily: 'EB Garamond', fontWeight: 600, fontSize: 54, letterSpacing: 3 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 40, fontStyle: 'italic' },
          entryName:        { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 36, fontStyle: 'italic' },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 90, roleGap: 55, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 48, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-rom-opening',
          type: 'opening-card',
          label: 'Title Card',
          durationInSeconds: 6,
          sequenceOverrides: {
            backgroundColor: '#FFF8F8',
            animationType: 'fade',
            textElements: [
              { id: 'bp-rom-t1', text: 'A Story About Love', x: 960, y: 450, color: '#C06070', fontSize: 28, fontFamily: 'EB Garamond', fontWeight: 300, textAlign: 'center', letterSpacing: 2, fontStyle: 'italic' },
              { id: 'bp-rom-t2', text: 'TITLE', x: 960, y: 545, color: '#D4606A', fontSize: 76, fontFamily: 'EB Garamond', fontWeight: 600, textAlign: 'center', letterSpacing: 4 },
            ],
          },
        },
        {
          id: 'bp-rom-scroll',
          type: 'scroll',
          label: 'Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-rom-end',
          type: 'end-card',
          label: 'End',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#FFF8F8',
            animationType: 'fade',
            textElements: [
              { id: 'bp-rom-e1', text: '...and they lived happily ever after.', x: 960, y: 540, color: '#C06070', fontSize: 34, fontFamily: 'EB Garamond', fontWeight: 300, textAlign: 'center', fontStyle: 'italic' },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-rom-copyright', '#C090A0', 'EB Garamond'),
        // Elk adds a whimsical touch to the romance palette
        elk('bp-rom-elk', 0.2),
        bgImage('bp-rom-bg', BG_ENVELOPE, 0.04),
      ],
      layerOrder: ['sequences', 'bp-rom-copyright', 'bp-rom-elk', 'bp-rom-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 8. Documentary Clean
  // ─────────────────────────────────────────────────────
  {
    name: 'Documentary Clean',
    description: 'Pure white background with charcoal editorial typography, Helvetica Neue, and tight professional spacing. Standard broadcast documentary style with maximum readability for TV and streaming.',
    genre: 'documentary',
    tags: ['documentary', 'broadcast', 'news', 'editorial', 'professional', 'clean', 'readable', 'TV', 'streaming'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#FFFFFF', entryName: '#202020', characterName: '#606060', roleTitle: '#404040', departmentHeader: '#000000', accent: '#0066CC' },
        fonts: {
          departmentHeader: { fontFamily: 'Helvetica Neue', fontWeight: 700, fontSize: 52, textTransform: 'uppercase', letterSpacing: 2 },
          roleTitle:        { fontFamily: 'Helvetica Neue', fontWeight: 500, fontSize: 38 },
          entryName:        { fontFamily: 'Helvetica Neue', fontWeight: 400, fontSize: 34 },
          characterName:    { fontFamily: 'Helvetica Neue', fontWeight: 300, fontSize: 30, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 46, departmentGap: 72, roleGap: 44, entryGap: 12, titleEntryGap: 18, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 60, fps: 30, roleTitlePosition: 'left', roleTitleColumnWidth: 36, resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-doc-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-doc-end',
          type: 'end-card',
          label: 'End',
          durationInSeconds: 3,
          sequenceOverrides: {
            backgroundColor: '#FFFFFF',
            animationType: 'fade',
            textElements: [
              { id: 'bp-doc-e1', text: 'This film was made possible by:', x: 960, y: 475, color: '#404040', fontSize: 28, fontFamily: 'Helvetica Neue', fontWeight: 400, textAlign: 'center' },
              { id: 'bp-doc-e2', text: 'PRODUCTION COMPANY', x: 960, y: 555, color: '#000000', fontSize: 36, fontFamily: 'Helvetica Neue', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 3 },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-doc-copyright', '#909090', 'Helvetica Neue'),
        bgImage('bp-doc-bg', BG_ENVELOPE, 0.03),
      ],
      layerOrder: ['sequences', 'bp-doc-copyright', 'bp-doc-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 9. Retro Film
  // ─────────────────────────────────────────────────────
  {
    name: 'Retro Film',
    description: 'Warm dark amber background with golden headers, wide uppercase letter spacing, and a gritty 1970s exploitation cinema aesthetic. For period pieces, grindhouse, and retro-styled productions.',
    genre: 'retro',
    tags: ['retro', '70s', 'vintage', 'amber', 'gold', 'grindhouse', 'period', 'warm', 'exploitation', 'old-film'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#1A1408', entryName: '#E8D890', characterName: '#B0A070', roleTitle: '#D8C070', departmentHeader: '#F5C842', accent: '#C8A030' },
        fonts: {
          departmentHeader: { fontFamily: 'Oswald', fontWeight: 700, fontSize: 58, textTransform: 'uppercase', letterSpacing: 8 },
          roleTitle:        { fontFamily: 'Oswald', fontWeight: 400, fontSize: 42, textTransform: 'uppercase', letterSpacing: 4 },
          entryName:        { fontFamily: 'Oswald', fontWeight: 300, fontSize: 36, letterSpacing: 2 },
          characterName:    { fontFamily: 'Oswald', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 54, departmentGap: 100, roleGap: 60, entryGap: 16, titleEntryGap: 24, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-retro-opening',
          type: 'opening-card',
          label: 'Title Splash',
          durationInSeconds: 7,
          sequenceOverrides: {
            backgroundColor: '#1A1408',
            animationType: 'zoom',
            textElements: [
              { id: 'bp-retro-t1', text: 'FILMED ON LOCATION', x: 960, y: 385, color: '#C8A030', fontSize: 20, fontFamily: 'Oswald', fontWeight: 400, textAlign: 'center', letterSpacing: 10, textTransform: 'uppercase' },
              { id: 'bp-retro-t2', text: 'TITLE', x: 960, y: 510, color: '#F5C842', fontSize: 88, fontFamily: 'Oswald', fontWeight: 700, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-retro-t3', text: 'IN GLORIOUS TECHNICOLOR', x: 960, y: 625, color: '#B0A070', fontSize: 18, fontFamily: 'Oswald', fontWeight: 300, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase' },
            ],
          },
        },
        // Standalone director card — role reference
        {
          id: 'bp-retro-dircard',
          type: 'card',
          label: 'Director Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#1A1408',
            animationType: 'zoom',
            textElements: [
              { id: 'bp-retro-dir-rt', text: 'DIRECTED BY', x: 960, y: 415, roleId: '', isRoleTitle: true, color: '#C8A030', fontSize: 24, fontFamily: 'Oswald', fontWeight: 400, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase' },
              { id: 'bp-retro-dir-en', text: 'Director Name', x: 960, y: 535, roleId: '', isRoleTitle: false, color: '#F5C842', fontSize: 62, fontFamily: 'Oswald', fontWeight: 700, textAlign: 'center', letterSpacing: 4, textTransform: 'uppercase' },
            ],
          },
        },
        {
          id: 'bp-retro-scroll',
          type: 'scroll',
          label: 'Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-retro-end',
          type: 'end-card',
          label: 'The End',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#1A1408',
            animationType: 'fade',
            textElements: [
              { id: 'bp-retro-e1', text: 'THE END', x: 960, y: 540, color: '#F5C842', fontSize: 80, fontFamily: 'Oswald', fontWeight: 700, textAlign: 'center', letterSpacing: 14, textTransform: 'uppercase' },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-retro-copyright', '#8A7840', 'Oswald'),
        bgImage('bp-retro-bg', BG_STAIRS, 0.08),
      ],
      layerOrder: ['sequences', 'bp-retro-copyright', 'bp-retro-bg'],
    },
  },

  // ─────────────────────────────────────────────────────
  // 10. Luxury Awards
  // ─────────────────────────────────────────────────────
  {
    name: 'Luxury Awards',
    description: 'Deep charcoal background with metallic gold department headers using gradient, light-weight serif body text, and a slow elegant scroll speed. Designed for awards ceremonies, galas, and prestige productions.',
    genre: 'awards',
    tags: ['awards', 'luxury', 'gold', 'metallic', 'prestige', 'elegant', 'gala', 'ceremony', 'formal', 'slow'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#0D0D0D', entryName: '#E0D8CC', characterName: '#A09880', roleTitle: '#C8B888', departmentHeader: '#D4AF37', accent: '#D4AF37' },
        fonts: {
          departmentHeader: { fontFamily: 'Cormorant Garamond', fontWeight: 700, fontSize: 60, textTransform: 'uppercase', letterSpacing: 6, gradientColors: ['#D4AF37', '#F5D878', '#D4AF37'] },
          roleTitle:        { fontFamily: 'Cormorant Garamond', fontWeight: 400, fontSize: 44, fontStyle: 'italic' },
          entryName:        { fontFamily: 'Cormorant Garamond', fontWeight: 300, fontSize: 38 },
          characterName:    { fontFamily: 'Cormorant Garamond', fontWeight: 300, fontSize: 34, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 60, departmentGap: 120, roleGap: 70, entryGap: 20, titleEntryGap: 28, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 40, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-awards-opening',
          type: 'opening-card',
          label: 'Ceremony Open',
          durationInSeconds: 8,
          sequenceOverrides: {
            backgroundColor: '#0D0D0D',
            animationType: 'fade',
            textElements: [
              { id: 'bp-awards-t1', text: 'THE ACADEMY PRESENTS', x: 960, y: 395, color: '#A09880', fontSize: 22, fontFamily: 'Cormorant Garamond', fontWeight: 300, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase', fontStyle: 'italic' },
              { id: 'bp-awards-t2', text: 'TITLE', x: 960, y: 510, color: '#D4AF37', fontSize: 80, fontFamily: 'Cormorant Garamond', fontWeight: 700, textAlign: 'center', letterSpacing: 5, textTransform: 'uppercase' },
              { id: 'bp-awards-t3', text: '— WINNER —', x: 960, y: 625, color: '#F5D878', fontSize: 26, fontFamily: 'Cormorant Garamond', fontWeight: 300, textAlign: 'center', letterSpacing: 10, fontStyle: 'italic' },
            ],
          },
        },
        // Standalone director honoree card — role reference, no scroll
        {
          id: 'bp-awards-dircard',
          type: 'card',
          label: 'Director Honoree',
          durationInSeconds: 6,
          sequenceOverrides: {
            backgroundColor: '#0D0D0D',
            animationType: 'fade',
            textElements: [
              { id: 'bp-awards-dir-rt', text: 'Best Director', x: 960, y: 380, roleId: '', isRoleTitle: true, color: '#D4AF37', fontSize: 28, fontFamily: 'Cormorant Garamond', fontWeight: 300, textAlign: 'center', fontStyle: 'italic', letterSpacing: 4, textTransform: 'uppercase' },
              { id: 'bp-awards-dir-en', text: 'Director Name', x: 960, y: 510, roleId: '', isRoleTitle: false, color: '#F5D878', fontSize: 66, fontFamily: 'Cormorant Garamond', fontWeight: 700, textAlign: 'center' },
              { id: 'bp-awards-dir-sub', text: 'for outstanding achievement in direction', x: 960, y: 610, color: '#7A7060', fontSize: 22, fontFamily: 'Cormorant Garamond', fontWeight: 300, textAlign: 'center', fontStyle: 'italic' },
            ],
          },
        },
        // Standalone lead actor honoree card — role reference
        {
          id: 'bp-awards-actorcard',
          type: 'card',
          label: 'Lead Actor Honoree',
          durationInSeconds: 6,
          sequenceOverrides: {
            backgroundColor: '#0D0D0D',
            animationType: 'fade',
            textElements: [
              { id: 'bp-awards-act-rt', text: 'Best Lead Performance', x: 960, y: 380, roleId: '', isRoleTitle: true, color: '#D4AF37', fontSize: 26, fontFamily: 'Cormorant Garamond', fontWeight: 300, textAlign: 'center', fontStyle: 'italic', letterSpacing: 3, textTransform: 'uppercase' },
              { id: 'bp-awards-act-en', text: 'Actor Name', x: 960, y: 510, roleId: '', isRoleTitle: false, color: '#F5D878', fontSize: 66, fontFamily: 'Cormorant Garamond', fontWeight: 700, textAlign: 'center' },
              { id: 'bp-awards-act-sub', text: 'for outstanding achievement in acting', x: 960, y: 610, color: '#7A7060', fontSize: 22, fontFamily: 'Cormorant Garamond', fontWeight: 300, textAlign: 'center', fontStyle: 'italic' },
            ],
          },
        },
        // Standalone producer honoree card — role reference
        {
          id: 'bp-awards-prodcard',
          type: 'card',
          label: 'Producer Honoree',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#0D0D0D',
            animationType: 'fade',
            textElements: [
              { id: 'bp-awards-prod-rt', text: 'Produced by', x: 960, y: 400, roleId: '', isRoleTitle: true, color: '#C8B888', fontSize: 26, fontFamily: 'Cormorant Garamond', fontWeight: 300, textAlign: 'center', fontStyle: 'italic', letterSpacing: 3 },
              { id: 'bp-awards-prod-en', text: 'Producer Name', x: 960, y: 520, roleId: '', isRoleTitle: false, color: '#E0D8CC', fontSize: 58, fontFamily: 'Cormorant Garamond', fontWeight: 700, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-awards-fullcredits',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-awards-end',
          type: 'end-card',
          label: 'Closing',
          durationInSeconds: 7,
          sequenceOverrides: {
            backgroundColor: '#0D0D0D',
            animationType: 'fade',
            textElements: [
              { id: 'bp-awards-e1', text: 'WITH GRATITUDE', x: 960, y: 485, color: '#D4AF37', fontSize: 40, fontFamily: 'Cormorant Garamond', fontWeight: 700, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase' },
              { id: 'bp-awards-e2', text: 'No animals were harmed in the making of this film.', x: 960, y: 605, color: '#504838', fontSize: 20, fontFamily: 'Cormorant Garamond', fontWeight: 300, textAlign: 'center', fontStyle: 'italic' },
            ],
          },
        },
      ],
      freeElements: [
        copyright('bp-awards-copyright', '#6A6050', 'Cormorant Garamond'),
        bgImage('bp-awards-bg', BG_STAIRS, 0.06),
      ],
      layerOrder: ['sequences', 'bp-awards-copyright', 'bp-awards-bg'],
    },
  },

];

async function seed() {
  const MONGO_URL = process.env.MONGO_URI
    ?? `mongodb://${process.env.MONGO_HOST}:${process.env.MONGO_PORT}/${process.env.MONGO_DB}`;

  console.log('[Seed] Connecting to MongoDB...');
  await mongoose.connect(MONGO_URL);
  console.log('[Seed] Connected.');

  for (const bp of BLUEPRINTS) {
    const existing = await ReferenceProjectModel.findOne({ name: bp.name });
    if (existing) {
      console.log(`[Seed] Skipping existing: ${bp.name}`);
      continue;
    }

    const embeddingText = `${bp.name} ${bp.description} ${bp.genre} ${bp.tags.join(' ')}`;
    console.log(`[Seed] Embedding: ${bp.name}...`);
    const embedding = await embedReferenceProject(embeddingText);

    await ReferenceProjectModel.create({ ...bp, embedding, isBuiltIn: true });
    console.log(`[Seed] Created: ${bp.name}`);
  }

  console.log('[Seed] Done.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
