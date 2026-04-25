import { TemplateModel } from "../models/Template.model";
import { DEFAULT_TEMPLATE } from "../types/template.types";
import { attachQueueEvents } from "./queue";
import { JobType } from "../types/job.types";

async function seedBuiltInTemplates(): Promise<void> {
    const exists = await TemplateModel.findOne({ isBuiltIn: true });
    if (exists) return;

    const builtIns = [
        { ...DEFAULT_TEMPLATE, name: 'Classic Cinema', genre: 'classic' },
        {
            ...DEFAULT_TEMPLATE,
            name: 'Epic Opening',
            genre: 'classic',
            layout: { ...DEFAULT_TEMPLATE.layout, layoutType: 'title-cards', secondsPerCard: 4, animationType: 'zoom' },
            colors: { ...DEFAULT_TEMPLATE.colors, departmentHeader: '#FFD700', roleTitle: '#C0C0C0' },
            fonts: {
                departmentHeader: { family: 'Cinzel', weight: 700, style: 'normal' },
                roleTitle: { family: 'EB Garamond', weight: 400, style: 'italic' },
                entryName: { family: 'Cinzel', weight: 400, style: 'normal' },
            }
        },
        {
            ...DEFAULT_TEMPLATE,
            name: 'VFX Master',
            genre: 'action',
            layout: { ...DEFAULT_TEMPLATE.layout, layoutType: 'scroll', columns: 3, scrollSpeed: 80 },
            spacing: { ...DEFAULT_TEMPLATE.spacing, lineHeight: 40, departmentGap: 100, roleGap: 20 },
            fonts: {
                departmentHeader: { family: 'Inter', weight: 800, style: 'normal' },
                roleTitle: { family: 'Inter', weight: 600, style: 'normal' },
                entryName: { family: 'Inter', weight: 400, style: 'normal' },
            }
        },
        {
            ...DEFAULT_TEMPLATE,
            name: 'Horror Night',
            genre: 'horror',
            colors: { background: '#000000', entryName: '#F0F0F0', roleTitle: '#AA0000', departmentHeader: '#8B0000', accent: '#FF0000' },
        },
        {
            ...DEFAULT_TEMPLATE,
            name: 'Sci-Fi Pulse',
            genre: 'scifi',
            colors: { background: '#050A18', entryName: '#E0FFFF', roleTitle: '#00D4FF', departmentHeader: '#00FFFF', accent: '#7B2FBE' },
        },
        {
            ...DEFAULT_TEMPLATE,
            name: 'Modern Broadcast',
            genre: 'modern',
            layout: { 
                ...DEFAULT_TEMPLATE.layout, 
                layoutType: 'split-screen', 
                splitPosition: 'bottom', 
                splitRatio: 0.7,
                scrollSpeed: 100
            },
            colors: { background: '#1A1A1A', entryName: '#FFFFFF', roleTitle: '#00D4FF', departmentHeader: '#FFFFFF', accent: '#00D4FF' },
            fonts: {
                departmentHeader: { family: 'Inter', weight: 800, style: 'normal' },
                roleTitle: { family: 'Inter', weight: 400, style: 'normal' },
                entryName: { family: 'Inter', weight: 600, style: 'normal' },
            }
        },
    ];

    await TemplateModel.insertMany(builtIns.map((t) => ({ ...t, createdAt: new Date(), updatedAt: new Date() })));
    console.log('✅ Built-in templates seeded');
}

function addQueueEvents() {
    attachQueueEvents('parse', JobType.PARSE);
    attachQueueEvents('render-chunks', JobType.RENDER);
    attachQueueEvents('render-assemble', JobType.RENDER);
}


async function InitializeServer() {
    await seedBuiltInTemplates();
    addQueueEvents();
}

export { InitializeServer }