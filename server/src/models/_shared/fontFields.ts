import { SchemaDefinitionProperty } from 'mongoose';

// Plain object of Mongoose SchemaDefinitionProperty entries for typography fields.
// Spread into any schema that needs font styling; do NOT wrap in a Schema and
// then call `.add()` from elsewhere — that mutates the shared object at module
// load and silently leaks fields into unrelated schemas.
export const fontFields: Record<string, SchemaDefinitionProperty> = {
  color: String,
  fontSize: Number,
  fontWeight: { type: Number, default: 400, enum: [100, 200, 300, 400, 500, 600, 700, 800, 900] },
  fontFamily: String,
  fontStyle: { type: String, enum: ['normal', 'italic'] },
  textDecoration: { type: String, enum: ['none', 'underline', 'line-through'] },
  textDecorationStyle: { type: String, enum: ['solid', 'dashed', 'dotted', 'wavy', 'double'] },
  textDecorationColor: String,
  textDecorationThickness: Number,
  underlineOffset: Number,
  letterSpacing: Number,
  textTransform: { type: String, enum: ['none', 'uppercase', 'lowercase', 'capitalize'] },
  textAlign: { type: String, enum: ['left', 'center', 'right'] },
  isHighlighted: Boolean,
  textShadowOffsetX: Number,
  textShadowOffsetY: Number,
  textShadowBlur:    Number,
  textShadowColor:   String,
  strokeWidth: Number,
  strokeColor: String,
  gradientColors: [String],
  gradientAngle:  Number,
  glowColor:  String,
  glowSize:   Number,
  glowLayers: Number,
};
