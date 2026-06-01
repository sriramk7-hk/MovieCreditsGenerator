import mongoose from 'mongoose';
import { TemplateModel } from "../models/Template.model";
import { ProjectModel } from "../models/Project.model";
import { CreditModel } from "../models/Credit.model";
import { MediaModel } from "../models/Media.model";
import { DEFAULT_TEMPLATE } from "../types/template.types";
import { MediaCategory } from "../constants/mediaCategory";
import { uploadToR2 } from "./r2Upload";
import { attachQueueEvents } from "./queue";
import { JobType } from "../types/job.types";
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import { distAwarePath } from './paths';

const _srcDir = distAwarePath(__dirname, '..', '../../../../src');

const generateMassiveCredits = (targetCount: number) => {
  const departments = [
    { name: "Cast", roles: ["Starring", "Supporting Cast", "Stunt Doubles"], ratio: 0.1 },
    { name: "Direction & Production", roles: ["Assistant Directors", "Production Assistants", "Producers"], ratio: 0.05 },
    { name: "Visual Effects", roles: ["Compositors", "3D Artists", "Roto Artists", "Matchmove", "VFX Production"], ratio: 0.5 }, // Massive section
    { name: "Art Department", roles: ["Set Dressers", "Concept Artists", "Draftspersons", "Prop Makers"], ratio: 0.15 },
    { name: "Sound & Music", roles: ["Foley Artists", "Sound Editors", "Orchestra", "Choir"], ratio: 0.1 },
    { name: "Special Thanks", roles: ["Corporate Partners", "Supporting Studios", "Individual Thanks"], ratio: 0.1 }
  ];

  let currentTotal = 0;
  const result = departments.map((dept, deptIdx) => {
    const deptId = new mongoose.Types.ObjectId();
    const namesInDept = Math.floor(targetCount * dept.ratio);
    
    const roles = dept.roles.map((roleTitle, roleIdx) => {
      const roleId = new mongoose.Types.ObjectId();
      const namesInRole = Math.floor(namesInDept / dept.roles.length);
      
      const entries = Array.from({ length: namesInRole }).map(() => {
        currentTotal++;
        return {
          _id: new mongoose.Types.ObjectId(),
          name: `User_${currentTotal}_Name`,
          characterName: dept.name === "Cast" ? `Character_${currentTotal}` : null,
          type: "text",
          flagged: Math.random() > 0.98, // Randomly flag some for testing AI consistency
        };
      });

      return {
        _id: roleId,
        title: roleTitle,
        order: roleIdx,
        layoutType: "block",
        entries: entries
      };
    });

    return {
      _id: deptId,
      name: dept.name,
      order: deptIdx,
      roles: roles
    };
  });

  return result;
};

async function seedMassiveCredits(): Promise<void> {
    const exists = await CreditModel.findOne({ userId: 'massive_test_user' });
    if (exists) return;

    const departments = generateMassiveCredits(2000);
    const massiveCredit = new CreditModel({
        userId: 'massive_test_user',
        departments,
        status: 'completed'
    });

    await massiveCredit.save();
    console.log('✅ Massive credits seeded (2000 entries)');

    // Also update the mock-credits.json file
    const dataPath = path.join(_srcDir, 'data/mock-credits.json');
    try {
        fs.writeFileSync(dataPath, JSON.stringify({ departments }, null, 2));
        console.log('✅ mock-credits.json updated with massive data');
    } catch (err) {
        console.error('❌ Failed to update mock-credits.json:', err);
    }
}

async function seedBuiltInTemplates(): Promise<void> {
    const exists = await TemplateModel.findOne({ isBuiltIn: true });
    if (exists) return;

    const builtIns = [
        { ...DEFAULT_TEMPLATE, name: 'Classic Cinema', genre: 'classic' },
        {
            ...DEFAULT_TEMPLATE,
            name: 'Epic Opening',
            genre: 'classic',
            layout: { ...DEFAULT_TEMPLATE.layout },
            colors: { ...DEFAULT_TEMPLATE.colors, departmentHeader: '#FFD700', roleTitle: '#C0C0C0' },
            fonts: {
                departmentHeader: { ...DEFAULT_TEMPLATE.fonts.departmentHeader, family: 'Cinzel', size: 60, weight: 700 },
                roleTitle: { ...DEFAULT_TEMPLATE.fonts.roleTitle, family: 'EB Garamond', size: 44, style: 'italic' as const },
                entryName: { ...DEFAULT_TEMPLATE.fonts.entryName, family: 'Cinzel', size: 40 },
                characterName: { ...DEFAULT_TEMPLATE.fonts.characterName, family: 'EB Garamond', size: 36, style: 'italic' as const },
            }
        },
        {
            ...DEFAULT_TEMPLATE,
            name: 'VFX Master',
            genre: 'action',
            layout: { ...DEFAULT_TEMPLATE.layout, columns: 3, scrollSpeed: 80 },
            spacing: { ...DEFAULT_TEMPLATE.spacing, lineHeight: 52, departmentGap: 110, roleGap: 55, entryGap: 16 },
            fonts: {
                departmentHeader: { ...DEFAULT_TEMPLATE.fonts.departmentHeader, family: 'Inter', size: 52, weight: 800 },
                roleTitle: { ...DEFAULT_TEMPLATE.fonts.roleTitle, family: 'Inter', size: 38, weight: 600, style: 'normal' as const },
                entryName: { ...DEFAULT_TEMPLATE.fonts.entryName, family: 'Inter', size: 34, weight: 400 },
                characterName: { ...DEFAULT_TEMPLATE.fonts.characterName, family: 'Inter', size: 30, weight: 400 },
            }
        },
        {
            ...DEFAULT_TEMPLATE,
            name: 'Horror Night',
            genre: 'horror',
            colors: { background: '#000000', entryName: '#F0F0F0', roleTitle: '#AA0000', departmentHeader: '#8B0000', characterName: '#CCCCCC', accent: '#FF0000' },
        },
        {
            ...DEFAULT_TEMPLATE,
            name: 'Sci-Fi Pulse',
            genre: 'scifi',
            colors: { background: '#050A18', entryName: '#E0FFFF', roleTitle: '#00D4FF', departmentHeader: '#00FFFF', characterName: '#A0D8EF', accent: '#7B2FBE' },
        },
        {
            ...DEFAULT_TEMPLATE,
            name: 'Modern Broadcast',
            genre: 'modern',
            layout: { ...DEFAULT_TEMPLATE.layout, scrollSpeed: 100 },
            colors: { background: '#1A1A1A', entryName: '#FFFFFF', roleTitle: '#00D4FF', departmentHeader: '#FFFFFF', characterName: '#CCCCCC', accent: '#00D4FF' },
            fonts: {
                departmentHeader: { ...DEFAULT_TEMPLATE.fonts.departmentHeader, family: 'Inter', size: 56, weight: 800, style: 'normal' as const },
                roleTitle: { ...DEFAULT_TEMPLATE.fonts.roleTitle, family: 'Inter', size: 42, weight: 400, style: 'normal' as const },
                entryName: { ...DEFAULT_TEMPLATE.fonts.entryName, family: 'Inter', size: 38, weight: 600, style: 'normal' as const },
                characterName: { ...DEFAULT_TEMPLATE.fonts.characterName, family: 'Inter', size: 34, weight: 400, style: 'normal' as const },
            }
        },
    ];

    await TemplateModel.insertMany(builtIns.map((t) => ({ ...t, createdAt: new Date(), updatedAt: new Date() })));
    console.log('✅ Built-in templates seeded');
}

async function seedBuiltInProjects(): Promise<void> {
    const exists = await ProjectModel.findOne({ isBuiltIn: true });
    if (exists) return;

    const templates = await TemplateModel.find({ isBuiltIn: true }).sort({ createdAt: 1 });
    if (templates.length === 0) return;

    const projects = templates.map((template) => ({
        projectName: template.name,
        isBuiltIn: true,
        status: 'active',
        videos: [
            {
                videoName: 'Template Preview',
                baseTemplateId: template._id,
                templateModifications: {},
                departmentOverrides: [],
                roleOverrides: [],
                entryOverrides: [],
                sequences: [
                    {
                        id: uuidv4(),
                        type: 'scroll',
                        durationInSeconds: 120,
                        label: 'Credits Roll',
                    },
                ],
            },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
    }));

    await ProjectModel.insertMany(projects);
    console.log(`✅ Built-in projects seeded (${projects.length})`);
}

function addQueueEvents() {
    attachQueueEvents('parse', JobType.PARSE);
    attachQueueEvents('render-chunks', JobType.RENDER);
    attachQueueEvents('render-assemble', JobType.RENDER);
}


const FOLDER_CATEGORY_MAP: Record<string, MediaCategory> = {
  'backgrounds': MediaCategory.Overlay,
  'cute-animals': MediaCategory.CuteAnimals,
  'emojis': MediaCategory.Emojis,
};

type AssetMeta = {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  r2Key: string;
  category: MediaCategory;
};

async function seedBuiltInMediaAssets(): Promise<void> {
  const exists = await MediaModel.findOne({ source: 'preinstalled' });
  if (exists) return;

  const elementsDir = path.join(_srcDir, 'assets/elements');

  // Phase 1: collect all file metadata synchronously
  const assets: AssetMeta[] = [];
  for (const [folder, category] of Object.entries(FOLDER_CATEGORY_MAP)) {
    const folderPath = path.join(elementsDir, folder);
    if (!fs.existsSync(folderPath)) continue;

    const files = fs.readdirSync(folderPath).filter((f) => fs.statSync(path.join(folderPath, f)).isFile());
    for (const filename of files) {
      const ext = path.extname(filename).toLowerCase();
      const mimeType = ext === '.svg' ? 'image/svg+xml' : ext === '.gif' ? 'image/gif' : 'image/png';
      assets.push({
        buffer: fs.readFileSync(path.join(folderPath, filename)),
        filename,
        mimeType,
        r2Key: `preinstalled/${folder}/${filename}`,
        category,
      });
    }
  }

  // Phase 2: upload in concurrent batches to balance throughput vs rate limits
  const BATCH_SIZE = 5;
  const records: any = [];

  for (let i = 0; i < assets.length; i += BATCH_SIZE) {
    const batch = assets.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map((asset) => uploadToR2(asset.buffer, asset.r2Key, asset.mimeType)),
    );

    results.forEach((result, idx) => {
      const asset = batch[idx];
      if (result.status === 'fulfilled') {
        records.push({
          url: result.value,
          r2Key: asset.r2Key,
          filename: asset.filename,
          type: asset.mimeType === 'image/gif' ? 'animation' : 'image',
          source: 'preinstalled',
          category: asset.category,
          mimeType: asset.mimeType,
          fileSize: asset.buffer.byteLength,
        });
      } else {
        console.error(`❌ Failed to upload preinstalled asset ${asset.filename}:`, result.reason);
      }
    });
  }

  if (records.length > 0) {
    await MediaModel.insertMany(records);
    console.log(`✅ Seeded ${records.length} built-in media assets`);
  }
}

async function InitializeServer() {
    await seedBuiltInTemplates();
    await seedBuiltInProjects();
    // await seedBuiltInMediaAssets();
    // await seedMassiveCredits();
    addQueueEvents();
}

export { InitializeServer, generateMassiveCredits }
