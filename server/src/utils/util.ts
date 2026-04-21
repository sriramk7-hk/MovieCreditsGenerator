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