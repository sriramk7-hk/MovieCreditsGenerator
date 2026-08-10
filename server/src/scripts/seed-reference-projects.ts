/**
 * Seed script: populates the referenceprojects collection with 8 design-matched style blueprints.
 * Run from server/: npx ts-node -r tsconfig-paths/register src/scripts/seed-reference-projects.ts
 *
 * structureBlueprint mirrors VideoDeliverable:
 *   - templateModifications : Partial<TemplateObject>   — colors / fonts / spacing / layout
 *   - sequences             : VideoSequence[]           — card, scroll, opening-card, end-card
 *   - freeElements          : FreeElement[]             — overlays (copyright text)
 *   - layerOrder            : string[]                  — index 0 = top z-index
 *
 * CardTextElement.roleId / isRoleTitle:
 *   roleId = "" is a placeholder; the caller substitutes the real Role._id.
 *   isRoleTitle = true  → renderer draws the role title text
 *   isRoleTitle = false → renderer draws all entry names under that role
 *
 * Text positioning in card sequences (1920×1080 canvas, 83px safe-area margin):
 *   left-aligned   → x=83, no width, textAlign='left'
 *   right-aligned  → x=83, width=1754, textAlign='right'  (text ends at x=1837)
 *   center-aligned → x=0,  width=1920, textAlign='center'
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { ReferenceProjectModel } from '../models/ReferenceProject.model';
import { embedReferenceProject } from '../services/embedding.service';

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

const BLUEPRINTS = [

  // ─────────────────────────────────────────────────────────────────────────
  // 1. Cinematic Top-Left
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'Cinematic Top-Left',
    description: 'Pure black backdrop with elegant EB Garamond serif names and Space Mono role labels anchored to the top-left corner. Clean cinematic card style for directors, writers, and key crew.',
    genre: 'cinematic-top-left',
    tags: ['cinematic', 'black', 'serif', 'top-left', 'elegant', 'minimal', 'card', 'corner-anchor'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#000000', entryName: '#F0F0F0', characterName: '#AAAAAA', roleTitle: '#9B9B9B', departmentHeader: '#FFFFFF' },
        fonts: {
          departmentHeader: { fontFamily: 'EB Garamond', fontWeight: 700, fontSize: 52, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 32, textTransform: 'uppercase', letterSpacing: 3 },
          entryName:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 64 },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 90, roleGap: 55, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-tl-opening',
          type: 'opening-card',
          label: 'Title Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-tl-open-sub',   text: 'A FILM', x: 0, y: 460, width: 1920, color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-tl-open-title', text: 'TITLE',  x: 0, y: 510, width: 1920, color: '#F0F0F0', fontSize: 72, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-tl-dircard',
          type: 'card',
          label: 'Director Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-tl-dir-rt', text: 'Directed by',   x: 83, y: 86,  roleId: '', isRoleTitle: true,  color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'left', letterSpacing: 5, textTransform: 'uppercase' },
              { id: 'bp-tl-dir-en', text: 'Director Name', x: 83, y: 134, roleId: '', isRoleTitle: false, color: '#F0F0F0', fontSize: 68, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'left' },
            ],
          },
        },
        {
          id: 'bp-tl-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-tl-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-tl-end-t', text: 'FIN', x: 0, y: 490, width: 1920, color: '#F0F0F0', fontSize: 64, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center', letterSpacing: 10 },
            ],
          },
        },
      ],
      freeElements: [ copyright('bp-tl-copyright', '#555555', 'EB Garamond') ],
      layerOrder: ['sequences', 'bp-tl-copyright'],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 2. Cinematic Top-Right
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'Cinematic Top-Right',
    description: 'Pure black backdrop with elegant EB Garamond serif names and Space Mono role labels anchored to the top-right corner. Right-aligned card style ideal for cinematographers and art department credits.',
    genre: 'cinematic-top-right',
    tags: ['cinematic', 'black', 'serif', 'top-right', 'elegant', 'minimal', 'card', 'corner-anchor', 'right-aligned'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#000000', entryName: '#F0F0F0', characterName: '#AAAAAA', roleTitle: '#9B9B9B', departmentHeader: '#FFFFFF' },
        fonts: {
          departmentHeader: { fontFamily: 'EB Garamond', fontWeight: 700, fontSize: 52, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 32, textTransform: 'uppercase', letterSpacing: 3 },
          entryName:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 64 },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 90, roleGap: 55, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-tr-opening',
          type: 'opening-card',
          label: 'Title Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-tr-open-sub',   text: 'A FILM', x: 0, y: 460, width: 1920, color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-tr-open-title', text: 'TITLE',  x: 0, y: 510, width: 1920, color: '#F0F0F0', fontSize: 72, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-tr-dircard',
          type: 'card',
          label: 'Director of Photography Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-tr-dir-rt', text: 'Director of Photography', x: 83, y: 86,  width: 1754, roleId: '', isRoleTitle: true,  color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'right', letterSpacing: 5, textTransform: 'uppercase' },
              { id: 'bp-tr-dir-en', text: 'Cinematographer Name',   x: 83, y: 134, width: 1754, roleId: '', isRoleTitle: false, color: '#F0F0F0', fontSize: 68, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'right' },
            ],
          },
        },
        {
          id: 'bp-tr-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-tr-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-tr-end-t', text: 'FIN', x: 0, y: 490, width: 1920, color: '#F0F0F0', fontSize: 64, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center', letterSpacing: 10 },
            ],
          },
        },
      ],
      freeElements: [ copyright('bp-tr-copyright', '#555555', 'EB Garamond') ],
      layerOrder: ['sequences', 'bp-tr-copyright'],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 3. Cinematic Bottom-Left
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'Cinematic Bottom-Left',
    description: 'Pure black backdrop with elegant EB Garamond serif names and Space Mono role labels anchored to the bottom-left corner. Ideal for production design, costume, and art direction credits.',
    genre: 'cinematic-bottom-left',
    tags: ['cinematic', 'black', 'serif', 'bottom-left', 'elegant', 'minimal', 'card', 'corner-anchor'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#000000', entryName: '#F0F0F0', characterName: '#AAAAAA', roleTitle: '#9B9B9B', departmentHeader: '#FFFFFF' },
        fonts: {
          departmentHeader: { fontFamily: 'EB Garamond', fontWeight: 700, fontSize: 52, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 32, textTransform: 'uppercase', letterSpacing: 3 },
          entryName:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 64 },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 90, roleGap: 55, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-bl-opening',
          type: 'opening-card',
          label: 'Title Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-bl-open-sub',   text: 'A FILM', x: 0, y: 460, width: 1920, color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-bl-open-title', text: 'TITLE',  x: 0, y: 510, width: 1920, color: '#F0F0F0', fontSize: 72, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-bl-dircard',
          type: 'card',
          label: 'Production Design Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-bl-dir-rt', text: 'Production Design', x: 83, y: 617, roleId: '', isRoleTitle: true,  color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'left', letterSpacing: 5, textTransform: 'uppercase' },
              { id: 'bp-bl-dir-en', text: 'Designer Name',     x: 83, y: 659, roleId: '', isRoleTitle: false, color: '#F0F0F0', fontSize: 68, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'left' },
            ],
          },
        },
        {
          id: 'bp-bl-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-bl-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-bl-end-t', text: 'FIN', x: 0, y: 490, width: 1920, color: '#F0F0F0', fontSize: 64, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center', letterSpacing: 10 },
            ],
          },
        },
      ],
      freeElements: [ copyright('bp-bl-copyright', '#555555', 'EB Garamond') ],
      layerOrder: ['sequences', 'bp-bl-copyright'],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 4. Cinematic Bottom-Right
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'Cinematic Bottom-Right',
    description: 'Pure black backdrop with elegant EB Garamond serif names and Space Mono role labels anchored to the bottom-right corner. Right-aligned lower-corner card for costume, makeup, and post-production credits.',
    genre: 'cinematic-bottom-right',
    tags: ['cinematic', 'black', 'serif', 'bottom-right', 'elegant', 'minimal', 'card', 'corner-anchor', 'right-aligned'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#000000', entryName: '#F0F0F0', characterName: '#AAAAAA', roleTitle: '#9B9B9B', departmentHeader: '#FFFFFF' },
        fonts: {
          departmentHeader: { fontFamily: 'EB Garamond', fontWeight: 700, fontSize: 52, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 32, textTransform: 'uppercase', letterSpacing: 3 },
          entryName:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 64 },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 90, roleGap: 55, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-br-opening',
          type: 'opening-card',
          label: 'Title Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-br-open-sub',   text: 'A FILM', x: 0, y: 460, width: 1920, color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-br-open-title', text: 'TITLE',  x: 0, y: 510, width: 1920, color: '#F0F0F0', fontSize: 72, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-br-dircard',
          type: 'card',
          label: 'Costume Design Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-br-dir-rt', text: 'Costume Design', x: 83, y: 617, width: 1754, roleId: '', isRoleTitle: true,  color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'right', letterSpacing: 5, textTransform: 'uppercase' },
              { id: 'bp-br-dir-en', text: 'Designer Name',  x: 83, y: 659, width: 1754, roleId: '', isRoleTitle: false, color: '#F0F0F0', fontSize: 68, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'right' },
            ],
          },
        },
        {
          id: 'bp-br-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-br-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-br-end-t', text: 'FIN', x: 0, y: 490, width: 1920, color: '#F0F0F0', fontSize: 64, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center', letterSpacing: 10 },
            ],
          },
        },
      ],
      freeElements: [ copyright('bp-br-copyright', '#555555', 'EB Garamond') ],
      layerOrder: ['sequences', 'bp-br-copyright'],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 5. Cinematic Bottom-Center
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'Cinematic Bottom-Center',
    description: 'Pure black backdrop with elegant EB Garamond serif names and Space Mono role labels centred at the bottom of frame. Balanced symmetrical card layout for music, editors, and lead producers.',
    genre: 'cinematic-bottom-center',
    tags: ['cinematic', 'black', 'serif', 'bottom-center', 'elegant', 'minimal', 'card', 'centered', 'symmetrical'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#000000', entryName: '#F0F0F0', characterName: '#AAAAAA', roleTitle: '#9B9B9B', departmentHeader: '#FFFFFF' },
        fonts: {
          departmentHeader: { fontFamily: 'EB Garamond', fontWeight: 700, fontSize: 52, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 32, textTransform: 'uppercase', letterSpacing: 3 },
          entryName:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 64 },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 90, roleGap: 55, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-bc-opening',
          type: 'opening-card',
          label: 'Title Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-bc-open-sub',   text: 'A FILM', x: 0, y: 460, width: 1920, color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-bc-open-title', text: 'TITLE',  x: 0, y: 510, width: 1920, color: '#F0F0F0', fontSize: 72, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-bc-dircard',
          type: 'card',
          label: 'Original Music Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-bc-dir-rt', text: 'Original Music', x: 0, y: 617, width: 1920, roleId: '', isRoleTitle: true,  color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 5, textTransform: 'uppercase' },
              { id: 'bp-bc-dir-en', text: 'Composer Name', x: 0, y: 659, width: 1920, roleId: '', isRoleTitle: false, color: '#F0F0F0', fontSize: 68, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-bc-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-bc-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-bc-end-t', text: 'FIN', x: 0, y: 490, width: 1920, color: '#F0F0F0', fontSize: 64, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center', letterSpacing: 10 },
            ],
          },
        },
      ],
      freeElements: [ copyright('bp-bc-copyright', '#555555', 'EB Garamond') ],
      layerOrder: ['sequences', 'bp-bc-copyright'],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 6. Cinematic Right-Middle
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'Cinematic Right-Middle',
    description: 'Pure black backdrop with elegant EB Garamond serif names and Space Mono role labels at mid-height anchored to the right edge. Asymmetric card for editors, VFX supervisors, and post-production credits.',
    genre: 'cinematic-right-middle',
    tags: ['cinematic', 'black', 'serif', 'right-middle', 'elegant', 'minimal', 'card', 'right-aligned', 'asymmetric', 'mid-height'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#000000', entryName: '#F0F0F0', characterName: '#AAAAAA', roleTitle: '#9B9B9B', departmentHeader: '#FFFFFF' },
        fonts: {
          departmentHeader: { fontFamily: 'EB Garamond', fontWeight: 700, fontSize: 52, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 32, textTransform: 'uppercase', letterSpacing: 3 },
          entryName:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 64 },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 32, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 90, roleGap: 55, entryGap: 16, titleEntryGap: 22, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-cr-opening',
          type: 'opening-card',
          label: 'Title Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-cr-open-sub',   text: 'A FILM', x: 0, y: 460, width: 1920, color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-cr-open-title', text: 'TITLE',  x: 0, y: 510, width: 1920, color: '#F0F0F0', fontSize: 72, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-cr-dircard',
          type: 'card',
          label: 'Editor Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-cr-dir-rt', text: 'Edited by',   x: 83, y: 355, width: 1754, roleId: '', isRoleTitle: true,  color: '#9B9B9B', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'right', letterSpacing: 5, textTransform: 'uppercase' },
              { id: 'bp-cr-dir-en', text: 'Editor Name', x: 83, y: 398, width: 1754, roleId: '', isRoleTitle: false, color: '#F0F0F0', fontSize: 68, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'right' },
            ],
          },
        },
        {
          id: 'bp-cr-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-cr-end',
          type: 'end-card',
          label: 'End Card',
          durationInSeconds: 4,
          sequenceOverrides: {
            backgroundColor: '#000000',
            animationType: 'fade',
            textElements: [
              { id: 'bp-cr-end-t', text: 'FIN', x: 0, y: 490, width: 1920, color: '#F0F0F0', fontSize: 64, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center', letterSpacing: 10 },
            ],
          },
        },
      ],
      freeElements: [ copyright('bp-cr-copyright', '#555555', 'EB Garamond') ],
      layerOrder: ['sequences', 'bp-cr-copyright'],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 7. Sci-Fi Mono
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'Sci-Fi Mono',
    description: 'Dark navy backdrop with Space Mono monospace typography, centred credits, and thin horizontal divider lines bracketing each role+name block. Cool blue-grey palette for science fiction, cyberpunk, and tech-thriller productions.',
    genre: 'sci-fi',
    tags: ['sci-fi', 'monospace', 'navy', 'dark', 'futuristic', 'minimal', 'center', 'dividers', 'cool', 'tech', 'space-mono'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#0D1B2A', entryName: '#E8EFF5', characterName: '#6B8FAB', roleTitle: '#6B8FAB', departmentHeader: '#A8C8E8' },
        fonts: {
          departmentHeader: { fontFamily: 'Space Mono', fontWeight: 700, fontSize: 40, textTransform: 'uppercase', letterSpacing: 6 },
          roleTitle:        { fontFamily: 'Space Mono', fontWeight: 400, fontSize: 20, textTransform: 'uppercase', letterSpacing: 5 },
          entryName:        { fontFamily: 'Space Mono', fontWeight: 400, fontSize: 52, textTransform: 'uppercase', letterSpacing: 8 },
          characterName:    { fontFamily: 'Space Mono', fontWeight: 300, fontSize: 22, letterSpacing: 3 },
        },
        spacing: { lineHeight: 50, departmentGap: 80, roleGap: 50, entryGap: 14, titleEntryGap: 20, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-scifi-opening',
          type: 'opening-card',
          label: 'System Online',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#0D1B2A',
            animationType: 'fade',
            textElements: [
              { id: 'bp-scifi-open-div', text: '────────', x: 0, y: 430, width: 1920, color: '#3D5A72', fontSize: 12, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center' },
              { id: 'bp-scifi-open-sub', text: 'A FILM',  x: 0, y: 455, width: 1920, color: '#6B8FAB', fontSize: 14, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase' },
              { id: 'bp-scifi-open-title', text: 'TITLE', x: 0, y: 500, width: 1920, color: '#E8EFF5', fontSize: 72, fontFamily: 'Space Mono', fontWeight: 700, textAlign: 'center', letterSpacing: 10, textTransform: 'uppercase' },
              { id: 'bp-scifi-open-div2', text: '────────', x: 0, y: 583, width: 1920, color: '#3D5A72', fontSize: 12, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-scifi-dircard',
          type: 'card',
          label: 'Director Card',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#0D1B2A',
            animationType: 'fade',
            textElements: [
              // Thin divider line above the role block
              { id: 'bp-scifi-div1',  text: '────────', x: 0, y: 307, width: 1920, color: '#3D5A72', fontSize: 12, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center' },
              { id: 'bp-scifi-dir-rt', text: 'Directed by',   x: 0, y: 350, width: 1920, roleId: '', isRoleTitle: true,  color: '#6B8FAB', fontSize: 18, fontFamily: 'Space Mono', fontWeight: 300, textAlign: 'center', letterSpacing: 6, textTransform: 'uppercase' },
              { id: 'bp-scifi-dir-en', text: 'Director Name', x: 0, y: 408, width: 1920, roleId: '', isRoleTitle: false, color: '#E8EFF5', fontSize: 68, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center', letterSpacing: 8, textTransform: 'uppercase' },
              // Thin divider line below the name
              { id: 'bp-scifi-div2',  text: '────────', x: 0, y: 480, width: 1920, color: '#3D5A72', fontSize: 12, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
        {
          id: 'bp-scifi-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-scifi-end',
          type: 'end-card',
          label: 'End',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#0D1B2A',
            animationType: 'fade',
            textElements: [
              { id: 'bp-scifi-end-div1', text: '────────', x: 0, y: 458, width: 1920, color: '#3D5A72', fontSize: 12, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center' },
              { id: 'bp-scifi-end-t',    text: 'THE END', x: 0, y: 490, width: 1920, color: '#E8EFF5', fontSize: 48, fontFamily: 'Space Mono', fontWeight: 700, textAlign: 'center', letterSpacing: 10, textTransform: 'uppercase' },
              { id: 'bp-scifi-end-div2', text: '────────', x: 0, y: 548, width: 1920, color: '#3D5A72', fontSize: 12, fontFamily: 'Space Mono', fontWeight: 400, textAlign: 'center' },
            ],
          },
        },
      ],
      freeElements: [ copyright('bp-scifi-copyright', '#6B8FAB', 'Space Mono') ],
      layerOrder: ['sequences', 'bp-scifi-copyright'],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 8. Arthouse Vertical Split
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'Arthouse Vertical Split',
    description: 'Warm sepia right panel paired with a dark key-art left panel in a 40/60 split-screen. EB Garamond serif typography scrolling through Director, Cinematography, Production Design, and Music credits. Evokes arthouse cinema and festival films.',
    genre: 'arthouse',
    tags: ['arthouse', 'split-screen', 'sepia', 'warm', 'serif', 'festival', 'cinematic', 'elegant', 'film', 'stacked'],
    structureBlueprint: {
      templateModifications: {
        colors: { background: '#3D2B1F', entryName: '#F0EBE0', characterName: '#B8A898', roleTitle: '#9B8B7B', departmentHeader: '#D4B88A' },
        fonts: {
          departmentHeader: { fontFamily: 'EB Garamond', fontWeight: 700, fontSize: 52, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 20, textTransform: 'uppercase', letterSpacing: 4 },
          entryName:        { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 58 },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 300, fontSize: 30, fontStyle: 'italic' },
        },
        spacing: { lineHeight: 52, departmentGap: 80, roleGap: 50, entryGap: 16, titleEntryGap: 20, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 1, scrollSpeed: 50, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
      },
      sequences: [
        {
          id: 'bp-arthouse-split',
          type: 'split-screen',
          label: 'Opening Credits',
          durationInSeconds: 10,
          splitScreenConfig: { position: 'right', brollRatio: 0.40 },
          sequenceOverrides: {
            animationType: 'fade',
          },
        },
        {
          id: 'bp-arthouse-scroll',
          type: 'scroll',
          label: 'Full Credits',
          durationInSeconds: 0,
          isSelectiveScroll: false,
        },
        {
          id: 'bp-arthouse-end',
          type: 'end-card',
          label: 'Closing',
          durationInSeconds: 5,
          sequenceOverrides: {
            backgroundColor: '#3D2B1F',
            animationType: 'fade',
            textElements: [
              { id: 'bp-arthouse-end-t', text: 'with gratitude', x: 0, y: 490, width: 1920, color: '#D4B88A', fontSize: 42, fontFamily: 'EB Garamond', fontWeight: 400, textAlign: 'center', fontStyle: 'italic' },
            ],
          },
        },
      ],
      freeElements: [ copyright('bp-arthouse-copyright', '#9B8B7B', 'EB Garamond') ],
      layerOrder: ['sequences', 'bp-arthouse-copyright'],
    },
  },

  // ─────────────────────────────────────────────────────────────────────────
  // 9. South Indian Music Video Credits — cinematic layered backdrop
  //    Textured mustard paper background, decorative blue border frame,
  //    lotus-hand corner ornaments, top-center namaste emblem, mixed hero +
  //    hero-multiscript rows in a Tamil + English roll.
  // ─────────────────────────────────────────────────────────────────────────
  {
    name: 'South Indian Music Video Credits',
    description: 'Vintage mustard paper backdrop with decorative blue border and lotus corner ornaments. Mixes big hero rows, multi-script Tamil + English hero rows, and dense three-column classic sections. Buttery cinema easing with edge fade — inspired by South Indian film music-video end credits.',
    genre: 'music-video-vintage',
    tags: ['music-video', 'south-indian', 'tamil', 'multi-script', 'vintage', 'textured', 'ornamental', 'hero-rows', 'cinematic'],
    structureBlueprint: {
      templateModifications: {
        colors: {
          background: '#D9B94A',
          entryName: '#1A1A1A',
          characterName: '#3A2E1F',
          roleTitle: '#3A2E1F',
          departmentHeader: '#1F1A0F',
        },
        fonts: {
          departmentHeader: { fontFamily: 'Playfair Display', fontWeight: 700, fontSize: 56, textTransform: 'uppercase', letterSpacing: 4 },
          roleTitle:        { fontFamily: 'EB Garamond', fontWeight: 500, fontSize: 34, letterSpacing: 2 },
          entryName:        { fontFamily: 'Playfair Display', fontWeight: 800, fontSize: 46 },
          characterName:    { fontFamily: 'EB Garamond', fontWeight: 400, fontSize: 30, fontStyle: 'italic' },
          scriptFonts: ['ta'],
        },
        spacing: { lineHeight: 56, departmentGap: 90, roleGap: 44, entryGap: 14, titleEntryGap: 20, topPadding: 1080, bottomPadding: 1080 },
        layout: { columns: 3, scrollSpeed: 55, fps: 30, roleTitlePosition: 'top', resolution: { width: 1920, height: 1080 } },
        backdrop: {
          imageUrl: 'https://images.unsplash.com/photo-1519972064555-542444e71b54?w=1920&auto=format&fit=crop',
          opacity: 1,
          blendMode: 'normal',
        },
        borderOverlay: {
          imageUrl: 'https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/.github/images/decorative-frame.png',
          opacity: 0.95,
          inset: 0,
        },
        ornaments: [
          {
            id: 'orn-lotus-bl',
            imageUrl: 'https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/.github/images/lotus-hand.png',
            position: 'bottom-left',
            size: { w: 220 },
            opacity: 1,
            animation: 'sway',
            animationSpeed: 6,
            zLayer: 'above-border',
          },
          {
            id: 'orn-lotus-br',
            imageUrl: 'https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/.github/images/lotus-hand.png',
            position: 'bottom-right',
            size: { w: 220 },
            opacity: 1,
            animation: 'sway',
            animationSpeed: 6,
            zLayer: 'above-border',
          },
          {
            id: 'orn-namaste',
            imageUrl: 'https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/.github/images/namaste-circle.png',
            position: 'top-center',
            size: { w: 96 },
            opacity: 0.9,
            animation: 'fade-in',
            animationSpeed: 1.5,
            zLayer: 'above-border',
          },
        ],
        motion: {
          easing: 'cinema',
          easeInSec: 1.6,
          easeOutSec: 1.6,
          edgeFadePercent: 10,
          motionBlur: true,
          motionBlurThresholdPps: 90,
          motionBlurStrength: 0.05,
        },
      },
      sequences: [
        {
          id: 'bp-svy-scroll',
          type: 'scroll',
          label: 'Layered Music Video Credits',
          durationInSeconds: 60,
          isSelectiveScroll: true,
          renderManifest: [
            // Hero: single big role
            { targetId: '', itemType: 'role', order: 0, rowVariant: 'hero' },
            // Hero-multiscript: English + Tamil label + name
            { targetId: '', itemType: 'role', order: 1, rowVariant: 'hero-multiscript', scriptLabels: [{ language: 'ta', label: 'ஒளிப்பதிவாளர்' }] },
            // Dense 3-column sections
            { targetId: '', itemType: 'role', order: 2 },
            { targetId: '', itemType: 'role', order: 3 },
            { targetId: '', itemType: 'role', order: 4 },
          ],
        },
      ],
      freeElements: [ copyright('bp-svy-copyright', '#3A2E1F', 'EB Garamond') ],
      layerOrder: ['sequences', 'bp-svy-copyright'],
    },
  },

];

async function seed() {
  const MONGO_URL = process.env.MONGO_URI
    ?? `mongodb://${process.env.MONGO_HOST}:${process.env.MONGO_PORT}/${process.env.MONGO_DB}`;

  console.log('[Seed] Connecting to MongoDB...');
  await mongoose.connect(MONGO_URL);
  console.log('[Seed] Connected.');

  const deleted = await ReferenceProjectModel.deleteMany({ isBuiltIn: true });
  console.log(`[Seed] Deleted ${deleted.deletedCount} existing built-in blueprints.`);

  for (const bp of BLUEPRINTS) {
    const embeddingText = `${bp.name} ${bp.description} ${bp.genre} ${(bp.tags as string[]).join(' ')}`;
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
