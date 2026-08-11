export enum MediaCategory {
  Divider = 'divider',
  Logo = 'logo',
  LowerThird = 'lower-third',
  Overlay = 'overlay',
  Animation = 'animation',
  Image = 'image',
  Emojis = 'emojis',
  CuteAnimals = 'cute-animals',
  Backdrop = 'backdrop',
  Border = 'border',
  Ornament = 'ornament'
}

/** Keyword → category map used by the chat agent to infer category from natural-language prompts. */
export const PROMPT_CATEGORY_KEYWORDS: Record<string, MediaCategory> = {
  divider: MediaCategory.Divider,
  logo: MediaCategory.Logo,
  'lower third': MediaCategory.LowerThird,
  'lower-third': MediaCategory.LowerThird,
  overlay: MediaCategory.Overlay,
  watermark: MediaCategory.Logo,
  background: MediaCategory.Backdrop,
  backdrop: MediaCategory.Backdrop,
  border: MediaCategory.Border,
  frame: MediaCategory.Border,
  ornament: MediaCategory.Ornament,
  emblem: MediaCategory.Ornament,
  animation: MediaCategory.Animation,
  gif: MediaCategory.Animation,
  image: MediaCategory.Image,
  emojis: MediaCategory.Emojis,
  'cute-animals': MediaCategory.CuteAnimals
};
